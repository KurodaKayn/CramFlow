import { test } from "node:test";
import assert from "node:assert/strict";
import type { Practice } from "../types/practice";
import { dayKey, planDays, planRequest } from "./plan";

function session(results: Practice["results"]): Practice {
  return {
    id: "s",
    bankId: "a",
    questions: [],
    cursor: 0,
    createdAt: "",
    results,
  };
}

function questions(count: number, bankId = "a") {
  return Array.from({ length: count }, (_, index) => ({
    id: `q${index}`,
    bankId,
  }));
}

const now = new Date("2026-12-12T12:00:00Z");

test("caps the daily queue by the available minutes", () => {
  const days = planDays(questions(10), [{ id: "a", targetScore: 90 }], [], {
    minutes: 6,
    now,
  });
  assert.equal(days.length, 1);
  assert.equal(days[0].day, "2026-12-12");
  assert.equal(days[0].queue.length, 4);
  assert.equal(
    days[0].queue.every((item) => item.isNew),
    true,
  );
  assert.equal(days[0].projects[0].remaining, 4);
  assert.equal(days[0].completed, 0);
});

test("skips work finished today and simulates the following days", () => {
  const sessions = [
    session({
      q0: {
        answer: [],
        correct: true,
        blanks: [],
        rating: 3,
        at: "2026-12-12T01:00:00Z",
      },
      q1: {
        answer: [],
        correct: true,
        blanks: [],
        rating: 3,
        at: "2026-12-11T01:00:00Z",
      },
    }),
  ];
  const days = planDays(questions(10), [{ id: "a" }], sessions, {
    minutes: 600,
    days: 2,
    now,
  });
  assert.equal(days[0].completed, 1);
  assert.equal(
    days[0].queue.some((item) => item.id === "q0"),
    false,
  );
  assert.equal(
    days[0].queue.some((item) => item.id === "q1"),
    true,
  );
  assert.equal(days[1].day, "2026-12-13");
  assert.equal(days[1].completed, 0);
  // 第一天被排入的题在模拟里视为已复习，第二天仍然全部可选
  assert.equal(days[1].queue.length, 10);
});

test("defers questions moved to a later day", () => {
  const days = planDays(questions(10), [{ id: "a" }], [], {
    minutes: 600,
    days: 2,
    moves: { q1: "2026-12-20" },
    now,
  });
  assert.equal(
    days[0].queue.some((item) => item.id === "q1"),
    false,
  );
  assert.equal(
    days[1].queue.some((item) => item.id === "q1"),
    false,
  );
});

test("pulls a manually scheduled question to the front", () => {
  const days = planDays(questions(10), [{ id: "a" }], [], {
    minutes: 6,
    moves: { q9: "2026-12-12" },
    now,
  });
  assert.equal(days[0].queue[0].id, "q9");
});

test("projects score against the exam date or a week ahead", () => {
  const days = planDays(
    questions(2),
    [{ id: "a", examDate: "2026-12-20", targetScore: 100 }, { id: "b" }],
    [],
    { minutes: 45, now },
  );
  assert.equal(days[0].projects[0].targetDate, "2026-12-20");
  assert.equal(days[0].projects[0].score, 0);
  assert.equal(days[0].projects[1].targetDate, "2026-12-19");
});

test("the exam target date stays on the exam day across timezones", () => {
  const days = planDays(
    questions(2),
    [{ id: "a", examDate: "2026-12-20", targetScore: 100 }],
    [],
    { minutes: 45, offset: 480, now },
  );
  assert.equal(days[0].projects[0].targetDate, "2026-12-20");
});

test("dayKey stays on UTC by default so it matches /today", () => {
  assert.equal(dayKey(new Date("2026-12-12T23:30:00Z")), "2026-12-12");
});

test("day keys follow the client timezone offset", () => {
  const late = new Date("2026-12-12T23:30:00Z");
  assert.equal(dayKey(late, 480), "2026-12-13");
  assert.equal(dayKey(late, -300), "2026-12-12");
  const days = planDays(questions(2), [{ id: "a" }], [], {
    days: 2,
    offset: 480,
    now: late,
  });
  assert.deepEqual(
    days.map((day) => day.day),
    ["2026-12-13", "2026-12-14"],
  );
});

test("planRequest defaults and rejects out-of-range input", () => {
  assert.deepEqual(planRequest(undefined), {
    days: 1,
    minutes: 45,
    moves: {},
    offset: 0,
  });
  assert.deepEqual(
    planRequest({
      days: 7,
      minutes: 90,
      moves: { q1: "2026-12-20" },
      offset: 480,
    }),
    {
      days: 7,
      minutes: 90,
      moves: { q1: "2026-12-20" },
      offset: 480,
    },
  );
  assert.throws(() => planRequest({ days: 0 }), /error\.plan_invalid/);
  assert.throws(() => planRequest({ days: 91 }), /error\.plan_invalid/);
  assert.throws(() => planRequest({ minutes: 0 }), /error\.plan_invalid/);
  assert.throws(() => planRequest({ minutes: 601 }), /error\.plan_invalid/);
  assert.throws(() => planRequest({ offset: 900 }), /error\.plan_invalid/);
  assert.throws(() => planRequest({ moves: [] }), /error\.plan_invalid/);
  assert.throws(
    () => planRequest({ moves: { q1: "12/20" } }),
    /error\.plan_invalid/,
  );
});
