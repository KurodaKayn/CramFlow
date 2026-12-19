import { test } from "node:test";
import assert from "node:assert/strict";
import type { Practice } from "../types/practice";
import { dayKey, planDays, planRequest } from "./plan";

const project = {
  id: "a",
  planId: "current",
  examDate: "2026-12-30",
  targetScore: 100,
};
function day(n: number) {
  return `2026-12-${String(n).padStart(2, "0")}`;
}
function session(n: number, correct: boolean, id = "q0"): Practice {
  const at = `${day(n)}T09:00:00Z`;
  return {
    id: at,
    bankId: "a",
    planId: "current",
    questions: [],
    cursor: 0,
    createdAt: at,
    results: {
      [id]: { at, correct, rating: correct ? 3 : 1, blanks: [], answer: [] },
    },
  };
}
function plan(n: number, sessions: Practice[], count = 1, targetScore = 100) {
  const questions = Array.from({ length: count }, (_, i) => ({
    id: `q${i}`,
    bankId: "a",
  }));
  return planDays(
    [...questions, { id: "other", bankId: "b" }],
    [{ ...project, targetScore }, { id: "b" }],
    sessions,
    { now: new Date(`${day(n)}T12:00:00Z`) },
  )[0];
}

test("首日全库、跨日续练，排除旧计划和临时练习", () => {
  const sessions: Practice[] = [
    { ...session(1, true), planId: undefined },
    { ...session(1, true), planId: "old" },
  ];
  assert.equal(plan(1, sessions, 550).queue.length, 550);
  sessions.push(session(1, true));
  assert.equal(plan(1, sessions, 550).completed, 1);
  assert.equal(plan(2, sessions, 550).queue.length, 549);
  assert.equal(plan(2, sessions).projects.length, 1);
});
test("答错次日必练，改对后间隔 2、4、8 天，再错重置", () => {
  const sessions = [session(1, false)];
  assert.equal(plan(1, sessions).projects[0].nextDate, day(2));
  assert.equal(plan(2, sessions, 1, 1).queue.length, 1);
  for (const [n, next] of [
    [2, 4],
    [4, 8],
    [8, 16],
  ]) {
    sessions.push(session(n, true));
    assert.equal(plan(n, sessions).projects[0].nextDate, day(next));
    assert.equal(plan(next - 1, sessions).queue.length, 0);
    assert.equal(plan(next, sessions).queue.length, 1);
  }
  assert.equal(plan(16, sessions, 1, 1).queue.length, 0);
  sessions.push(session(16, false));
  assert.equal(plan(17, sessions).queue.length, 1);
});
test("首轮答对十天后按目标决定是否复习，达标保留考前节点", () => {
  const sessions = [session(1, true)];
  assert.equal(plan(1, sessions).projects[0].nextDate, day(11));
  assert.equal(plan(10, sessions).queue.length, 0);
  assert.equal(plan(11, sessions).queue.length, 1);
  assert.equal(plan(11, sessions, 1, 1).queue.length, 0);
  assert.equal(plan(11, sessions, 1, 1).projects[0].nextDate, day(28));
});
test("考前两天全刷，前一天只补错漏，考试日停止", () => {
  const sessions = [session(27, true)];
  assert.equal(plan(28, sessions, 3, 1).queue.length, 3);
  sessions.push(session(28, true), session(28, false, "q1"));
  assert.equal(plan(28, sessions, 3).projects[0].nextDate, day(29));
  assert.deepEqual(
    plan(29, sessions, 3).queue.map((q) => q.id),
    ["q1", "q2"],
  );
  assert.equal(plan(29, [], 3).queue.length, 3);
  assert.equal(plan(30, sessions, 3).projects.length, 0);
});
test("先保留必练，再按项目内收益排序，分批前不截断", () => {
  const sessions = [session(1, true, "q500")];
  const today = plan(11, sessions, 501);
  assert.equal(today.queue.length, 501);
  assert.equal(today.queue[0].id, "q500");
  assert.equal(today.queue[1].id, "q0");
  assert.equal(plan(1, []).projects[0].score, null);
  assert.equal(typeof plan(11, sessions, 501).projects[0].score, "number");
});
test("按客户端自然日计算，拒绝超范围时差", () => {
  const now = new Date("2026-12-01T16:00:00Z");
  assert.equal(dayKey(now, 480), day(2));
  assert.throws(() => planRequest({ offset: 900 }));
  assert.equal(
    planDays([{ id: "q0", bankId: "a" }], [project], [session(1, false)], {
      now,
      offset: 480,
    })[0].queue.length,
    1,
  );
});
