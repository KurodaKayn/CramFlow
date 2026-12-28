import { beforeEach, expect, test, vi } from "vitest";
import { api } from "@/lib/api";
import { localDb } from "@/lib/local-db";
import { useAuthStore } from "@/model/auth";
import { useAppStore } from "@/model/store";
import type { Bank, Question } from "@/model/mock-data";

vi.mock("@/lib/api", () => ({ api: vi.fn() }));

const mockedApi = vi.mocked(api);

const bank = {
  id: "bank-1",
  name: "计算机网络",
  code: "CS·301",
  description: "",
  color: "#9a7448",
  examDate: "2026-12-25",
  daysLeft: 11,
  targetScore: 90,
  predictedScore: 86,
  accuracy: 82,
  questionCount: 1,
  mastered: 0,
  highRisk: 0,
  todayTotal: 0,
  todayDone: 0,
  dailyMinutes: 20,
  lastStudy: "",
} satisfies Bank;

const question = {
  id: "q-1",
  bankId: "bank-1",
  type: "single",
  stem: "TCP 第二次握手的标志位？",
  options: ["A", "B"],
  answer: ["B"],
  explanation: "",
  tags: [],
  mastery: 68,
  status: "borderline",
  wrongCount: 0,
  correctStreak: 0,
  difficulty: "medium",
} satisfies Question;

beforeEach(async () => {
  vi.resetAllMocks();
  await localDb.clear("user-a");
  useAppStore.setState({
    owner: "",
    banks: [],
    questions: [],
    activity: [],
    pendingSync: 0,
    pendingGoals: new Map(),
  });
});

test("计划先乐观更新，服务端失败时恢复原项目状态", async () => {
  useAppStore.setState({ owner: "user-a", banks: [bank] });
  const input = {
    planAction: "join",
    examDate: "2099-12-30",
    targetScore: 88,
  } as const;
  let resolveRequest!: (value: Bank) => void;
  mockedApi.mockReturnValueOnce(
    new Promise((resolve) => {
      resolveRequest = resolve;
    }),
  );
  const update = useAppStore.getState().updateBank(bank.id, input);
  expect(useAppStore.getState().banks[0]).toMatchObject({
    planId: `pending-${bank.id}`,
    examDate: input.examDate,
    targetScore: input.targetScore,
    questionCount: 1,
  });
  resolveRequest({ ...bank, ...input, planId: "plan-a", questionCount: 0 });
  await update;
  expect(mockedApi).toHaveBeenCalledWith(`/projects/${bank.id}`, "PATCH", {
    ...input,
    offset: -new Date().getTimezoneOffset(),
  });
  expect(useAppStore.getState().banks[0]).toMatchObject({
    planId: "plan-a",
    questionCount: 1,
    targetScore: 88,
  });

  mockedApi.mockRejectedValueOnce(new Error("offline"));
  await expect(
    useAppStore.getState().updateBank(bank.id, { ...input, targetScore: 90 }),
  ).rejects.toThrow("offline");
  expect(useAppStore.getState().banks[0]).toMatchObject({
    planId: "plan-a",
    targetScore: 88,
  });
});

test("serves the local snapshot before the network responds", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  mockedApi.mockRejectedValue(new Error("offline"));

  await useAppStore.getState().loadProjects("user-a");

  expect(useAppStore.getState().banks.map((item) => item.id)).toEqual([
    "bank-1",
  ]);
  expect(useAppStore.getState().questions).toHaveLength(1);
});

test("falls back to the network when no snapshot exists", async () => {
  mockedApi.mockResolvedValue({
    banks: [bank],
    activity: [],
    preferences: { wrongThreshold: 3 },
  });
  await useAppStore.getState().loadProjects("user-a");
  expect(mockedApi.mock.calls).toEqual([["/workspace"]]);

  expect(useAppStore.getState().banks).toHaveLength(1);
  expect(useAppStore.getState().wrongThreshold).toBe(3);
  const snapshot = await localDb.read("user-a");
  expect(snapshot?.wrongThreshold).toBe(3);
});

test("propagates the failure when no local snapshot exists", async () => {
  mockedApi.mockRejectedValue(new Error("offline"));
  await expect(useAppStore.getState().loadProjects("user-a")).rejects.toThrow(
    "offline",
  );
});

test("question edits update state immediately", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  mockedApi.mockRejectedValue(new Error("offline"));
  await useAppStore.getState().loadProjects("user-a");

  await useAppStore.getState().updateQuestion("q-1", { stem: "修改后的题干" });

  expect(useAppStore.getState().questions[0].stem).toBe("修改后的题干");
});

test("a background refresh merges pending edits and still applies server activity", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  const serverActivity = [
    { id: "q-1", at: "2026-12-14T01:00:00.000Z", rating: 3, correct: true },
  ];
  // PATCH 挂起不回包，保证刷新返回时队列里仍有未同步修改
  mockedApi.mockImplementation(async (path: string, method?: string) => {
    if (method === "PATCH") return new Promise(() => {});
    if (path === "/questions") return [{ ...question, stem: "服务端旧题干" }];
    return {
      banks: [{ ...bank, name: "服务端新名称" }],
      activity: serverActivity,
      preferences: { wrongThreshold: 2 },
    };
  });
  await localDb.mutateQueue("user-a", () => [
    {
      owner: "user-a",
      entity: "question",
      entityId: "q-1",
      op: "update",
      payload: {},
      createdAt: 1,
      retryCount: 0,
    },
  ]);

  await useAppStore.getState().loadProjects("user-a");
  await new Promise((resolve) => setTimeout(resolve, 20));

  // 有未同步编辑的实体保留本地值，其余实体照常吃服务端结果
  expect(useAppStore.getState().questions[0].stem).toBe(
    "TCP 第二次握手的标志位？",
  );
  expect(useAppStore.getState().banks[0].name).toBe("服务端新名称");
  expect(useAppStore.getState().activity).toEqual(serverActivity);
});

test("drops a refresh whose response was fetched before a local edit", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  mockedApi.mockRejectedValue(new Error("offline"));
  await useAppStore.getState().loadProjects("user-a");

  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const serverActivity = [
    { id: "q-1", at: "2026-12-14T02:00:00.000Z", rating: 1, correct: false },
  ];
  mockedApi.mockImplementation(async (path: string, method?: string) => {
    // PATCH 失败保持待同步状态，避免命中“同步成功后重新拉取”的另一条路径
    if (method === "PATCH") throw new Error("offline");
    await gate;
    if (path === "/questions") return [{ ...question, stem: "服务端旧题干" }];
    return {
      banks: [{ ...bank, name: "服务端旧名称" }],
      activity: serverActivity,
      preferences: { wrongThreshold: 2 },
    };
  });

  const loading = useAppStore.getState().loadProjects("user-a");
  await loading;
  // 后台刷新还卡在网络上时，用户先完成了一次编辑
  await useAppStore.getState().updateQuestion("q-1", { stem: "本地新题干" });
  release();
  await gate;
  await new Promise((resolve) => setTimeout(resolve, 20));

  expect(useAppStore.getState().questions[0].stem).toBe("本地新题干");
  expect(useAppStore.getState().banks[0].name).toBe("计算机网络");
  expect(useAppStore.getState().activity).toEqual(serverActivity);
});

test("question edits land in Dexie and the sync queue", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  mockedApi.mockRejectedValue(new Error("offline"));
  await useAppStore.getState().loadProjects("user-a");

  await useAppStore.getState().updateQuestion("q-1", { stem: "修改后的题干" });

  expect((await localDb.read("user-a"))?.questions[0].stem).toBe(
    "修改后的题干",
  );
  expect(
    (await localDb.pendingMutations("user-a")).map(
      (mutation) => mutation.entityId,
    ),
  ).toEqual(["q-1"]);
});

test("editing a missing entity fails instead of pretending to save", async () => {
  useAppStore.setState({ owner: "user-a" });
  await expect(
    useAppStore.getState().updateQuestion("missing", { stem: "x" }),
  ).rejects.toThrow("题目不存在");
});

test("logout clears the previous owner's snapshot and queue", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  await localDb.mutateQueue("user-a", () => [
    {
      owner: "user-a",
      entity: "question",
      entityId: "q-1",
      op: "update",
      payload: {},
      createdAt: 1,
      retryCount: 0,
    },
  ]);
  useAppStore.setState({ owner: "user-a" });
  mockedApi.mockImplementation(async () => ({ ok: true }));

  await useAuthStore.getState().logout();

  expect(await localDb.read("user-a")).toBeNull();
  expect(await localDb.pendingCount("user-a")).toBe(0);
  expect(useAppStore.getState().owner).toBe("");
});

test("test account sign-in calls the guest endpoint and loads workspace", async () => {
  mockedApi.mockImplementation(async (path: string) => {
    if (path === "/auth/guest")
      return {
        user: {
          id: "guest-1",
          email: "guest-1@guest.cramflow.example",
          name: "测试账号",
        },
      };
    return { banks: [], activity: [], preferences: { wrongThreshold: 2 } };
  });

  await useAuthStore.getState().startTestAccount();

  expect(mockedApi).toHaveBeenCalledWith("/auth/guest", "POST", {});
  expect(useAuthStore.getState().user?.id).toBe("guest-1");
  expect(useAppStore.getState().owner).toBe("guest-1");
  await localDb.clear("guest-1");
});

test("startup does not fetch every question", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  const paths: string[] = [];
  mockedApi.mockImplementation(async (path: string) => {
    paths.push(path);
    return { banks: [bank], activity: [], preferences: { wrongThreshold: 2 } };
  });

  await useAppStore.getState().loadProjects("user-a");
  await new Promise((resolve) => setTimeout(resolve, 10));

  expect(paths).not.toContain("/questions");
  expect(useAppStore.getState().questions).toHaveLength(1);
});

test("refresh reloads questions so mistake state updates after practice", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  mockedApi.mockRejectedValue(new Error("offline"));
  await useAppStore.getState().loadProjects("user-a");

  const updated = { ...question, inMistakes: true, wrongCount: 1 };
  const paths: string[] = [];
  mockedApi.mockImplementation(async (path: string) => {
    paths.push(path);
    if (path === "/questions") return [updated];
    return {
      banks: [bank],
      activity: [
        {
          id: "q-1",
          at: "2026-12-21T00:00:00.000Z",
          rating: 1,
          correct: false,
        },
      ],
      preferences: { wrongThreshold: 2 },
    };
  });

  await useAppStore.getState().refresh();

  expect(paths).toContain("/questions");
  expect(useAppStore.getState().questions[0]).toMatchObject({
    inMistakes: true,
    wrongCount: 1,
  });
});

test("loadQuestions merges pending edits and caches the result", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  mockedApi.mockRejectedValue(new Error("offline"));
  await useAppStore.getState().loadProjects("user-a");
  await useAppStore.getState().updateQuestion("q-1", { stem: "本地新题干" });

  const extra = { ...question, id: "q-2", stem: "服务端新增题目" };
  mockedApi.mockImplementation(async () => [
    { ...question, stem: "服务端旧题干" },
    extra,
  ]);

  await useAppStore.getState().loadQuestions();

  const byId = new Map(
    useAppStore.getState().questions.map((item) => [item.id, item]),
  );
  expect(byId.get("q-1")?.stem).toBe("本地新题干");
  expect(byId.get("q-2")?.stem).toBe("服务端新增题目");
  expect((await localDb.read("user-a"))?.questions).toHaveLength(2);
});

test("a confirmed question import replaces the stale snapshot", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [],
    activity: [],
    wrongThreshold: 2,
  });
  mockedApi.mockRejectedValue(new Error("offline"));
  await useAppStore.getState().loadProjects("user-a");

  const created = { ...question, id: "q-2", stem: "新导入的题目" };
  mockedApi.mockImplementation(async (path: string, method?: string) => {
    if (method === "POST") return { imported: 1, skipped: 0 };
    if (path === "/questions") return [created];
    return {
      banks: [{ ...bank, questionCount: 1 }],
      activity: [],
      preferences: { wrongThreshold: 2 },
    };
  });

  await useAppStore.getState().addQuestion(created);

  expect(useAppStore.getState().questions.map((item) => item.id)).toEqual([
    "q-2",
  ]);
  expect(useAppStore.getState().banks[0].questionCount).toBe(1);
});

test("a successful sync refreshes server-derived bank statistics", async () => {
  await localDb.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  mockedApi.mockRejectedValue(new Error("offline"));
  await useAppStore.getState().loadProjects("user-a");

  mockedApi.mockImplementation(async (path: string, method?: string) => {
    if (method === "PATCH") return {};
    if (path === "/questions") return [{ ...question, stem: "改好的题干" }];
    return {
      banks: [{ ...bank, questionCount: 7 }],
      activity: [],
      preferences: { wrongThreshold: 2 },
    };
  });

  await useAppStore.getState().updateQuestion("q-1", { stem: "改好的题干" });
  await new Promise((resolve) => setTimeout(resolve, 30));

  expect(useAppStore.getState().banks[0].questionCount).toBe(7);
  expect(useAppStore.getState().pendingSync).toBe(0);
});
