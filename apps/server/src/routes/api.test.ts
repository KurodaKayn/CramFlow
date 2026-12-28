import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  createDatabase,
  retryDatabaseRead,
  acquireConnection,
} from "../libs/database";
import { migrate, workspaceRepository } from "../repositories/mysql/workspace";
import {
  migrateQuestions,
  questionRepository,
} from "../repositories/mysql/questions";
import { createApi } from "./api";
import {
  migratePractice,
  practiceRepository,
} from "../repositories/mysql/practice";
import { grade } from "../services/practice";
import { previewQuestions, questionSchema } from "@cramflow/shared";
import {
  workspaceService,
  hashPassword,
  verifyPassword,
  credentials,
  projectInput,
  issueSessionToken,
} from "../services/workspace";

test("login timings release both connections and omit inputs", async (t) => {
  const input = { email: "sample@example.invalid", password: "sample-only" };
  const password_hash = await hashPassword(input.password);
  const release = t.mock.fn();
  const db = {
    getConnection: async () => ({
      release,
      query: async () => [[["1", input.email, "Test", password_hash]], []],
    }),
  } as unknown as ReturnType<typeof createDatabase>;
  const env = process.env.NODE_ENV;
  t.after(() => {
    if (env === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = env;
  });
  process.env.NODE_ENV = "development";
  const log = t.mock.method(console, "info", () => {});
  await workspaceService(workspaceRepository(db)).authenticate(input, false);
  assert.equal(release.mock.callCount(), 1);
  assert.deepEqual(
    log.mock.calls.map(({ arguments: args }) => args[1]),
    ["userByEmail.acquire", "userByEmail.sql", "verifyPassword"],
  );
  for (const { arguments: args } of log.mock.calls)
    assert.deepEqual(args, ["auth.timing", args[1], Number(args[2]), "ms"]);
});

test("database read retries only one recognized transient failure", async () => {
  let calls = 0;
  const result = await retryDatabaseRead(async () => {
    if (++calls === 1)
      throw Object.assign(new Error("reset"), { code: "ECONNRESET" });
    return "ok";
  });
  assert.equal(result, "ok");
  assert.equal(calls, 2);
  for (const code of [
    "ER_DUP_ENTRY",
    "ER_ACCESS_DENIED_ERROR",
    "ER_LOCK_DEADLOCK",
    "UNKNOWN",
  ]) {
    calls = 0;
    await assert.rejects(
      retryDatabaseRead(async () => {
        calls++;
        throw Object.assign(new Error(code), { code });
      }),
    );
    assert.equal(calls, 1);
  }
  calls = 0;
  await assert.rejects(
    retryDatabaseRead(async () => {
      calls++;
      throw Object.assign(new Error("reset"), { code: "ECONNRESET" });
    }),
  );
  assert.equal(calls, 2);
});

test("connection acquisition retries without replaying SQL", async () => {
  let acquisitions = 0,
    writes = 0;
  const db = {
    getConnection: async () => {
      if (++acquisitions === 1)
        throw Object.assign(new Error("reset"), { code: "ECONNRESET" });
      return {
        execute: async () => {
          writes++;
          throw Object.assign(new Error("reset"), { code: "ECONNRESET" });
        },
      };
    },
  } as unknown as ReturnType<typeof createDatabase>;
  const conn = await acquireConnection(db);
  await assert.rejects(conn.execute("INSERT INTO users VALUES (?)", ["id"]));
  assert.equal(acquisitions, 2);
  assert.equal(writes, 1);
});

test("pool bounds connection setup and enables idle cleanup", async () => {
  const db = createDatabase();
  try {
    const { config } = db.pool;
    assert.equal(config.maxIdle, 4);
    assert.equal(config.connectionLimit, 10);
    assert.equal(config.idleTimeout, 600_000);
    assert.equal(
      Reflect.get(config, "connectionConfig").connectTimeout,
      15_000,
    );
  } finally {
    await db.end();
  }
});

test("workspace loads one practice list with a valid JWT", async (t) => {
  const list = t.mock.fn(async () => [
    { results: { q: { at: "now", rating: 3, correct: true } } },
  ]);
  const api = createApi(
    ...([
      {
        projects: async () => [],
        preferences: async () => ({ wrongThreshold: 2 }),
      },
      { list: async () => [] },
      { list },
    ] as unknown as Parameters<typeof createApi>),
  );
  assert.equal((await api.request("/workspace")).status, 401);
  assert.equal(
    (
      await api.request("/workspace", {
        headers: { cookie: "session=invalid.token.value" },
      })
    ).status,
    401,
  );
  const token = await issueSessionToken({
    id: "owner",
    email: "owner@example.com",
    name: "Owner",
  });
  assert.equal(
    (
      await api.request("/workspace", {
        headers: { cookie: `session=${token}x` },
      })
    ).status,
    401,
  );
  const res = await api.request("/workspace", {
    headers: { cookie: `session=${token}` },
  });
  assert.deepEqual(await res.json(), {
    banks: [],
    activity: [{ id: "q", at: "now", rating: 3, correct: true }],
    preferences: { wrongThreshold: 2 },
  });
  assert.equal(list.mock.callCount(), 1);
  assert.deepEqual(list.mock.calls[0].arguments, ["owner"]);
});

test("密码加盐哈希及边界校验", async () => {
  const hash = await hashPassword("test-password");
  assert.notEqual(hash, await hashPassword("test-password"));
  assert.equal(await verifyPassword("test-password", hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
  assert.throws(() =>
    credentials({ email: "invalid", password: "12345678" }, false),
  );
});

test("optional exam dates reject nonexistent calendar days", () => {
  assert.equal(projectInput({ name: "Project", examDate: "" }).examDate, "");
  assert.equal(
    projectInput({ name: "Project", examDate: "2028-02-29" }).examDate,
    "2028-02-29",
  );
  for (const examDate of ["2026-02-29", "2026-02-31", "2026-13-01"])
    assert.throws(() => projectInput({ name: "Project", examDate }));
});

test("project appearance accepts safe icon ids and colors", () => {
  assert.deepEqual(
    {
      icon: projectInput({ name: "Project", icon: "flask-conical" }).icon,
      color: projectInput({ name: "Project", color: "#566baa" }).color,
    },
    { icon: "flask-conical", color: "#566baa" },
  );
  assert.deepEqual(
    {
      icon: projectInput({ name: "Project", icon: "<svg>" }).icon,
      color: projectInput({ name: "Project", color: "red" }).color,
    },
    { icon: "book-open", color: "#9a7448" },
  );
});

test("导入 JSON/CSV 校验与精确去重", () => {
  const q = {
    type: "single",
    stem: "题目",
    options: ["甲", "乙"],
    answer: ["A"],
  };
  const preview = previewQuestions(
    JSON.stringify([q, q, { ...q, answer: ["Z"] }]),
    "json",
  );
  assert.equal(preview[0].duplicate, false);
  assert.equal(preview[1].duplicate, true);
  assert.ok(preview[2].errors.length);
  assert.equal(
    previewQuestions(JSON.stringify([q]), "json", [questionSchema.parse(q)])[0]
      .duplicate,
    true,
  );
  const csv = 'type,stem,options,answer\nsingle,"含逗号,换行\n题干",甲|乙,A';
  assert.equal(
    previewQuestions(csv, "csv")[0].question?.stem,
    "含逗号,换行\n题干",
  );
  assert.throws(() => previewQuestions("{}", "json"));
  assert.throws(() => previewQuestions("[]", "json"));
});

test("真实 MySQL：注册登录、项目 CRUD、重新连接持久化与账号隔离", async () => {
  const db = createDatabase();
  const suffix = randomUUID();
  const emails = [`mvp-a-${suffix}@example.com`, `mvp-b-${suffix}@example.com`];
  const repo = workspaceRepository(db);
  const app = createApi(repo, questionRepository(db), practiceRepository(db));
  const call = (path: string, method = "GET", body?: unknown, cookie = "") =>
    app.request(`/api${path}`.replace("/api", ""), {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  try {
    await migrate(db);
    await migrateQuestions(db);
    await migratePractice(db);
    assert.equal((await call("/projects")).status, 401);
    const a = await call("/auth/register", "POST", {
      email: emails[0],
      password: "test-password",
      name: "测试 A",
    });
    assert.equal(a.status, 200);
    const cookieA = a.headers.get("set-cookie")!.split(";")[0];
    assert.match(a.headers.get("set-cookie")!, /HttpOnly/i);
    const b = await call("/auth/register", "POST", {
      email: emails[1],
      password: "test-password",
      name: "测试 B",
    });
    assert.equal(b.status, 200);
    const cookieB = b.headers.get("set-cookie")!.split(";")[0];
    assert.equal(
      (
        await call("/auth/register", "POST", {
          email: emails[0],
          password: "test-password",
          name: "重复",
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await call("/auth/login", "POST", {
          email: emails[0],
          password: "wrong-password",
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await call("/auth/login", "POST", {
          email: emails[0],
          password: "test-password",
        })
      ).status,
      200,
    );
    const created = await call(
      "/projects",
      "POST",
      {
        name: "持久化测试",
        description: "描述",
        examDate: "2026-12-25",
        targetScore: 92,
      },
      cookieA,
    );
    assert.equal(created.status, 201);
    const project = (await created.json()) as {
      id: string;
      examDate: string;
      targetScore: number;
    };
    assert.equal(project.examDate, "2026-12-25");
    assert.equal(project.targetScore, 92);
    assert.deepEqual(
      await (await call("/projects", "GET", undefined, cookieB)).json(),
      [],
    );
    assert.equal(
      (
        await call(
          `/projects/${project.id}`,
          "PATCH",
          { name: "越权" },
          cookieB,
        )
      ).status,
      404,
    );
    assert.equal(
      (await call(`/projects/${project.id}`, "DELETE", {}, cookieB)).status,
      404,
    );
    assert.equal(
      (
        await call(
          `/projects/${project.id}`,
          "PATCH",
          { name: "更新成功" },
          cookieA,
        )
      ).status,
      200,
    );
    const samples = [
      { type: "single", stem: "单选", options: ["甲", "乙"], answer: ["A"] },
      {
        type: "multiple",
        stem: "多选",
        options: ["甲", "乙", "丙"],
        answer: ["A", "C"],
      },
      { type: "truefalse", stem: "判断", options: [], answer: ["T"] },
      { type: "blank", stem: "填空", options: [], answer: ["甲", "乙"] },
      { type: "essay", stem: "简答", options: [], answer: ["参考，完整答案"] },
    ];
    const imported = await call(
      `/projects/${project.id}/questions`,
      "POST",
      samples,
      cookieA,
    );
    assert.deepEqual(await imported.json(), { imported: 5, skipped: 0 });
    assert.deepEqual(
      await (
        await call(
          `/projects/${project.id}/questions`,
          "POST",
          samples,
          cookieA,
        )
      ).json(),
      { imported: 0, skipped: 5 },
    );
    assert.equal(
      (
        await call(
          `/projects/${project.id}/questions`,
          "POST",
          samples,
          cookieB,
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await call(
          `/projects/${project.id}/questions`,
          "POST",
          [{ ...samples[0], answer: ["Z"] }],
          cookieA,
        )
      ).status,
      400,
    );
    const listed = (await (
      await call("/questions", "GET", undefined, cookieA)
    ).json()) as { id: string; stem: string }[];
    assert.equal(listed.length, 5);
    assert.deepEqual(
      await (await call("/questions", "GET", undefined, cookieB)).json(),
      [],
    );
    assert.equal(
      (await call(`/questions/${listed[0].id}`, "PATCH", samples[0], cookieB))
        .status,
      404,
    );
    assert.equal(
      (await call(`/questions/${listed[0].id}`, "DELETE", {}, cookieB)).status,
      404,
    );
    const today = (await (
      await call("/today", "GET", undefined, cookieA)
    ).json()) as { queue: { id: string }[] };
    assert.equal(today.queue.length, 0);
    const join = await call(
      `/projects/${project.id}`,
      "PATCH",
      {
        planAction: "join",
        examDate: "2099-12-25",
        targetScore: 90,
      },
      cookieA,
    );
    assert.equal(join.status, 200);
    const [first] = (await (
      await call("/plan", "POST", { offset: 480 }, cookieA)
    ).json()) as { queue: { id: string }[] }[];
    assert.equal(first.queue.length, 5);
    assert.equal(
      (
        await call(
          "/practice",
          "POST",
          { bankId: project.id, daily: true, ids: listed.map((q) => q.id) },
          cookieB,
        )
      ).status,
      404,
    );
    const secondProject = (await (
      await call("/projects", "POST", { name: "跨项目测试" }, cookieA)
    ).json()) as { id: string };
    await call(
      `/projects/${secondProject.id}/questions`,
      "POST",
      [samples[0]],
      cookieA,
    );
    const all = (await (
      await call("/questions", "GET", undefined, cookieA)
    ).json()) as { id: string }[];
    assert.equal(
      (
        await call(
          "/practice",
          "POST",
          { bankId: project.id, ids: all.map((q) => q.id) },
          cookieA,
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await call(
          "/practice",
          "POST",
          { bankId: project.id, daily: true, ids: all.map((q) => q.id) },
          cookieA,
        )
      ).status,
      404,
    );
    await call(`/projects/${secondProject.id}`, "DELETE", {}, cookieA);
    const started = await call(
      "/practice",
      "POST",
      {
        bankId: project.id,
        ids: listed.map((q) => q.id),
        shuffleOptions: true,
      },
      cookieA,
    );
    assert.equal(started.status, 201);
    const practice = (await started.json()) as {
      id: string;
      questions: { id: string; type: string; answer: string[] }[];
    };
    assert.equal(
      (
        await call(
          `/practice/${practice.id}/answer`,
          "POST",
          { questionId: practice.questions[0].id, answer: [] },
          cookieB,
        )
      ).status,
      404,
    );
    for (const q of practice.questions) {
      const input = {
        questionId: q.id,
        answer: q.answer,
        rating: q.type === "essay" ? 3 : undefined,
      };
      const first = await (
        await call(`/practice/${practice.id}/answer`, "POST", input, cookieA)
      ).json();
      const again = await (
        await call(
          `/practice/${practice.id}/answer`,
          "POST",
          { ...input, answer: ["wrong"] },
          cookieA,
        )
      ).json();
      assert.deepEqual(again, first);
      await call(
        `/practice/${practice.id}/next`,
        "POST",
        { questionId: q.id },
        cookieA,
      );
      await call(
        `/practice/${practice.id}/next`,
        "POST",
        { questionId: q.id },
        cookieA,
      );
    }
    const saved = await practiceRepository(db).list(
      (await repo.userByEmail(emails[0]))!.id,
    );
    const completedSession = saved.find((s) => s.id === practice.id)!;
    assert.equal(completedSession.cursor, 5);
    assert.equal(
      Object.values(completedSession.results).filter((r) => r.correct).length,
      5,
    );
    const readPlan = async () =>
      (await (await call("/today", "GET", undefined, cookieA)).json()) as {
        completed: number;
        queue: { id: string }[];
      };
    assert.equal((await readPlan()).queue.length, 5);
    const plannedQuestion = practice.questions.find((q) => q.type === "blank")!;
    const daily = (await (
      await call(
        "/practice",
        "POST",
        { bankId: project.id, daily: true, ids: [plannedQuestion.id] },
        cookieA,
      )
    ).json()) as { id: string };
    await call(
      `/practice/${daily.id}/answer`,
      "POST",
      { questionId: plannedQuestion.id, answer: plannedQuestion.answer },
      cookieA,
    );
    const progress = await readPlan();
    assert.equal(progress.completed, 1);
    assert.equal(progress.queue.length, 4);
    assert.ok(!progress.queue.some((q) => q.id === plannedQuestion.id));
    const preferences = await call(
      "/preferences",
      "PATCH",
      { wrongThreshold: 2 },
      cookieA,
    );
    assert.deepEqual(await preferences.json(), { wrongThreshold: 2 });
    assert.equal(
      (await call("/preferences", "PATCH", { wrongThreshold: 0 }, cookieA))
        .status,
      400,
    );
    const q = practice.questions.find((item) => item.type === "single")!;
    for (const [answer, inMistakes, wrongCount, correctStreak] of [
      [[], true, 1, 0],
      [q.answer, true, 1, 1],
      [q.answer, false, 1, 2],
      [[], true, 2, 0],
    ] as const) {
      const run = (await (
        await call(
          "/practice",
          "POST",
          { bankId: project.id, ids: [q.id] },
          cookieA,
        )
      ).json()) as { id: string; questions: { answer: string[] }[] };
      const body = {
        questionId: q.id,
        answer: answer.length ? run.questions[0].answer : [],
      };
      await call(`/practice/${run.id}/answer`, "POST", body, cookieA);
      await call(`/practice/${run.id}/answer`, "POST", body, cookieA);
      const items = (await (
        await call("/questions", "GET", undefined, cookieA)
      ).json()) as {
        id: string;
        inMistakes: boolean;
        wrongCount: number;
        correctStreak: number;
      }[];
      const actual = items.find((item) => item.id === q.id)!;
      assert.equal(actual.inMistakes, inMistakes);
      assert.equal(actual.wrongCount, wrongCount);
      assert.equal(actual.correctStreak, correctStreak);
    }
    assert.deepEqual(
      await (await call("/preferences", "GET", undefined, cookieB)).json(),
      { wrongThreshold: 2 },
    );
    await call("/preferences", "PATCH", { wrongThreshold: 4 }, cookieA);
    assert.deepEqual(
      await (await call("/preferences", "GET", undefined, cookieA)).json(),
      { wrongThreshold: 4 },
    );
    const blank = questionSchema.parse(samples[3]);
    assert.deepEqual(grade(blank, ["甲", "错"]).blanks, [true, false]);
    assert.equal(
      grade(questionSchema.parse(samples[1]), ["A", "A"]).correct,
      false,
    );
    assert.throws(() => grade(questionSchema.parse(samples[4]), ["answer"]));
    const secondDb = createDatabase();
    try {
      assert.equal(
        (
          await workspaceRepository(secondDb).projects(
            (await repo.userByEmail(emails[0]))!.id,
          )
        )[0].name,
        "更新成功",
      );
    } finally {
      await secondDb.end();
    }
    assert.equal(
      (await call(`/projects/${project.id}`, "DELETE", {}, cookieA)).status,
      200,
    );
    assert.deepEqual(
      await (await call("/projects", "GET", undefined, cookieA)).json(),
      [],
    );
    assert.deepEqual(
      await (await call("/questions", "GET", undefined, cookieA)).json(),
      [],
    );
    assert.deepEqual(
      await practiceRepository(db).list(
        (await repo.userByEmail(emails[0]))!.id,
      ),
      [],
    );
    const loggedOut = await call("/auth/logout", "POST", {}, cookieA);
    assert.equal(loggedOut.status, 200);
    assert.match(loggedOut.headers.get("set-cookie") ?? "", /session=;/);
    assert.equal((await call("/auth/me", "GET")).status, 401);
  } finally {
    for (const email of emails) {
      const user = await repo.userByEmail(email);
      if (user) {
        await db.execute("DELETE FROM practice_sessions WHERE user_id = ?", [
          user.id,
        ]);
        await db.execute("DELETE FROM questions WHERE user_id = ?", [user.id]);
        await db.execute("DELETE FROM projects WHERE user_id = ?", [user.id]);
        await db.execute("DELETE FROM preferences WHERE user_id = ?", [
          user.id,
        ]);
        await db.execute("DELETE FROM users WHERE id = ?", [user.id]);
      }
    }
    await db.end();
  }
});

test("真实 MySQL：测试账号各题库题量不同，登出即删除且不能跨设备登录", async () => {
  const db = createDatabase();
  const repo = workspaceRepository(db);
  const app = createApi(repo, questionRepository(db), practiceRepository(db));
  let guestEmail = "";
  try {
    const created = await app.request("/auth/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(created.status, 200);
    const setCookie = created.headers.get("set-cookie")!;
    assert.match(setCookie, /HttpOnly/i);
    const cookie = setCookie.split(";")[0];
    const body = (await created.json()) as {
      user: { id: string; email: string; name: string };
    };
    guestEmail = body.user.email;
    assert.match(guestEmail, /@guest\.cramflow\.example$/);

    const workspace = await app.request("/workspace", {
      headers: { Cookie: cookie },
    });
    assert.equal(workspace.status, 200);
    const data = (await workspace.json()) as {
      banks: Array<{ questionCount: number }>;
    };
    const counts = data.banks
      .map((bank) => bank.questionCount)
      .sort((a, b) => a - b);
    assert.deepEqual(counts, [5, 10, 20, 30, 40, 50]);

    const login = await app.request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: guestEmail,
        password: "test-account-password",
      }),
    });
    assert.equal(login.status, 403);

    const logout = await app.request("/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: "{}",
    });
    assert.equal(logout.status, 200);
    assert.equal(await repo.userByEmail(guestEmail), undefined);
    const reused = await app.request("/workspace", {
      headers: { Cookie: cookie },
    });
    assert.equal(reused.status, 401);
  } finally {
    if (guestEmail) {
      const user = await repo.userByEmail(guestEmail);
      if (user) {
        await db.execute("DELETE FROM practice_sessions WHERE user_id = ?", [
          user.id,
        ]);
        await db.execute("DELETE FROM questions WHERE user_id = ?", [user.id]);
        await db.execute("DELETE FROM projects WHERE user_id = ?", [user.id]);
        await db.execute("DELETE FROM preferences WHERE user_id = ?", [
          user.id,
        ]);
        await db.execute("DELETE FROM users WHERE id = ?", [user.id]);
      }
    }
    await db.end();
  }
});
