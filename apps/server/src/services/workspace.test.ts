import assert from "node:assert/strict";
import { test } from "node:test";
import { questionSchema } from "@cramflow/shared";
import type {
  PracticeRepository,
  QuestionRepository,
  WorkspaceRepository,
} from "../repositories/interfaces";
import type { Practice } from "../types/practice";
import { practiceService } from "./practice";
import { workspaceService } from "./workspace";

const goal = { examDate: "2096-02-29", targetScore: 90, offset: 480 };
const join = { ...goal, planAction: "join" };

function setup() {
  let project: Record<string, unknown> = {
    id: "a",
    name: "数学",
    examDate: goal.examDate,
    targetScore: goal.targetScore,
  };
  const workspace = {
    async project(userId, id) {
      if (userId === "user" && id === project.id) return project;
    },
    async createProject(_, data) {
      project = structuredClone(data);
    },
    async updateProject(_, __, data) {
      project = structuredClone(data) as Record<string, unknown>;
    },
  } as WorkspaceRepository;
  const service = workspaceService(workspace);
  const update = (input: Record<string, unknown>) =>
    service.updateProject("user", String(project.id), input);
  return { workspace, service, update };
}

test("创建与普通编辑不能伪造计划，改目标保留编号，重新加入生成新编号", async () => {
  const { service, update } = setup();
  const created = await service.createProject("user", {
    name: "数学",
    ...join,
    planId: "fake",
  });
  assert.equal(created.planId, null);
  const joined = await update({ ...join, planId: "fake" });
  assert.ok(joined.planId);
  assert.match(
    joined.planId,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assert.ok(!("planAction" in joined) && !("offset" in joined));
  await assert.rejects(update(join), /plan_invalid/);
  const edited = await update({
    name: "物理",
    planId: null,
    examDate: "",
    targetScore: 1,
  });
  assert.equal(edited.name, "物理");
  assert.equal(edited.planId, joined.planId);
  assert.equal(edited.examDate, goal.examDate);
  assert.equal(edited.targetScore, goal.targetScore);
  const changed = await update({
    planAction: "update",
    examDate: "2096-03-01",
    targetScore: 100,
    planId: "fake",
  });
  assert.equal(changed.planId, joined.planId);
  assert.equal(changed.examDate, "2096-03-01");
  assert.equal(changed.targetScore, 100);
  const left = await update({ planAction: "leave" });
  assert.equal(left.planId, null);
  assert.equal(left.examDate, "");
  assert.equal(left.targetScore, 100);
  assert.notEqual((await update(join)).planId, joined.planId);
});

test("旧项目必须显式加入，加入与修改都要求完整有效的本地未来目标", async (t) => {
  t.mock.method(Date, "now", () => Date.parse("2028-02-28T16:00:00Z"));
  const { update } = setup();
  await assert.rejects(
    update({ ...goal, planAction: "update" }),
    /plan_invalid/,
  );
  await assert.rejects(update({ planAction: "other" }), /plan_invalid/);
  assert.equal((await update({ planId: "fake" })).planId, null);
  for (const planAction of ["join", "update"]) {
    const input = { ...goal, planAction };
    for (const examDate of [
      undefined,
      "",
      "2028-02-29",
      "2028-02-30",
      "2028-3-1",
    ])
      await assert.rejects(update({ ...input, examDate }), /invalid_exam_date/);
    for (const targetScore of [undefined, 0, 101, 1.5, "80"])
      await assert.rejects(
        update({ ...input, targetScore }),
        /invalid_target_score/,
      );
    for (const offset of [null, -841, 841, 1.5, "480"])
      await assert.rejects(update({ ...input, offset }), /plan_invalid/);
    const result = await update({
      ...input,
      offset: -480,
      examDate: planAction === "join" ? "2028-03-01" : "2028-02-29",
      targetScore: 1,
    });
    assert.equal(result.targetScore, 1);
  }
});

test("本地考试日零点前拒绝重复加入，过期后重加使用新编号", async (t) => {
  let now = Date.parse("2028-02-28T15:59:59.999Z");
  t.mock.method(Date, "now", () => now);
  const { update } = setup();
  const first = await update({ ...join, examDate: "2028-02-29" });
  await assert.rejects(update(join), { status: 409 });
  now++;
  await assert.rejects(update({ ...join, offset: 0 }), { status: 409 });
  await assert.rejects(update({ ...goal, planAction: "update" }), {
    status: 409,
  });
  const renewed = await update(join);
  assert.ok(renewed.planId);
  assert.notEqual(renewed.planId, first.planId);
  await assert.rejects(update(join), { status: 409 });
});

test("每日练习只记录当前题库的计划编号，普通练习不记录，单批最多 500 题", async () => {
  const { workspace, update } = setup();
  const sessions: Practice[] = [];
  const repo = {
    async create(_, session) {
      sessions.push(structuredClone(session));
    },
  } as PracticeRepository;
  const question = questionSchema.parse({
    type: "blank",
    stem: "题目",
    answer: ["甲"],
  });
  const items = Array.from({ length: 501 }, (_, i) => ({
    ...question,
    id: String(i),
    bankId: i < 500 ? "a" : "b",
  }));
  const questions = {
    list: async (_userId: string) => items,
  } as QuestionRepository;
  const { start } = practiceService(repo, questions, workspace);
  const daily = { bankId: "a", ids: ["0"], daily: true, planId: "fake" };
  await assert.rejects(start("user", daily), /plan_invalid/);
  const joined = await update(join);
  await assert.rejects(start("other", daily), /project_not_found/);
  await assert.rejects(
    start("user", { ...daily, ids: ["0", "500"] }),
    /question_not_found/,
  );
  const ids = items.slice(0, 500).map((item) => item.id);
  await assert.rejects(
    start("user", { ...daily, ids: [...ids, "0"] }),
    /practice_invalid/,
  );
  assert.equal(sessions.length, 0);
  await start("user", { ...daily, daily: false });
  assert.ok(!("planId" in sessions[0]));
  await start("user", { ...daily, ids });
  assert.equal(sessions[1].questions.length, 500);
  await update({ planAction: "leave" });
  await assert.rejects(start("user", daily), /plan_invalid/);
  const rejoined = await update(join);
  await start("user", daily);
  assert.equal(sessions[1].planId, joined.planId);
  assert.equal(sessions[2].planId, rejoined.planId);
});
