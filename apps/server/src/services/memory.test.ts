import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryCard, retention, reviewGain } from "@cramflow/shared";
import { memoryStats, mistakeProgress } from "./practice";

test("mistake removal survives threshold increases until another wrong answer", () => {
  const sessions: Practice[] = [];
  function answer(correct: boolean, wrongThreshold: number) {
    sessions.push({
      id: String(sessions.length),
      bankId: "bank",
      questions: [],
      cursor: 0,
      createdAt: "",
      results: {
        q: {
          answer: [],
          correct,
          blanks: [],
          rating: correct ? 3 : 1,
          wrongThreshold,
          at: new Date(sessions.length * 1000).toISOString(),
        },
      },
    });
    return mistakeProgress("q", sessions).inMistakes;
  }
  assert.equal(answer(false, 2), true);
  assert.equal(answer(true, 2), true);
  assert.equal(answer(true, 2), false);
  assert.equal(answer(true, 4), false);
  assert.equal(answer(false, 4), true);
  assert.equal(answer(true, 4), true);
  assert.equal(answer(true, 4), true);
  assert.equal(answer(true, 4), true);
  assert.equal(answer(true, 4), false);
});
import type { Practice } from "../types/practice";

test("project statistics derive mastery and accuracy from actual answers", () => {
  const at = "2026-12-10T00:00:00Z";
  const sessions: Practice[] = [
    {
      id: "session",
      bankId: "bank",
      questions: [],
      cursor: 0,
      createdAt: at,
      results: {
        q1: { answer: ["A"], correct: true, blanks: [], rating: 3, at },
      },
    },
  ];
  const stats = memoryStats(["q1", "q2"], sessions, new Date(at));
  assert.equal(stats.mastered, 1);
  assert.equal(stats.unstudied, 1);
  assert.equal(stats.currentRetention, 50);
  assert.equal(stats.accuracy, 100);
  const exam = memoryStats(["q1", "q2"], sessions, new Date(at), "2027-12-10");
  assert.ok(exam.examRetention < exam.currentRetention);
  const before = memoryStats(["q1", "q2"], sessions, new Date("2026-12-09"));
  assert.equal(before.studied, 0);
  assert.equal(before.unstudied, 2);
  assert.equal(before.currentRetention, 0);
  assert.equal(before.accuracy, 0);
  assert.equal(
    memoryStats(["q1", "q2"], sessions, new Date("2027-12-10")).highRisk,
    1,
  );
  assert.equal(memoryStats([], sessions, new Date(at)).currentRetention, 0);
});

test("FSRS replays chronological instants and predicts forgetting", () => {
  const first = { at: "2026-12-10T10:00:00+08:00", rating: 3 as const };
  const second = { at: "2026-12-10T05:00:00Z", rating: 1 as const };
  const card = memoryCard([second, first])!;
  assert.deepEqual(card, memoryCard([first, second]));
  assert.equal(
    card.last_review?.toISOString(),
    new Date(second.at).toISOString(),
  );
  assert.equal(card.reps, 2);
  assert.equal(memoryCard([]), null);
  assert.equal(retention(null, new Date()), 0);
  const now = new Date("2026-12-12T00:00:00Z");
  const target = new Date("2026-12-25T00:00:00Z");
  assert.ok(retention(card, now) > retention(card, target));
  assert.ok(reviewGain(card, now, target) > 0);
  assert.throws(() => memoryCard([{ at: "invalid", rating: 3 }]));
});
