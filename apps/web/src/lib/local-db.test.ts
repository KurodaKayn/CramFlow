import { beforeEach, expect, test } from "vitest";
import { CramFlowDatabase, localStore } from "@/lib/local-db";
import type { Bank, Question } from "@/model/mock-data";
import type { Activity } from "@/model/planning";

const bank = {
  id: "bank-1",
  name: "计算机网络",
  code: "CS·301",
  description: "",
  color: "#000000",
  examDate: "12 月 25 日",
  daysLeft: 14,
  targetScore: 90,
  predictedScore: 86.4,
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

const activity = [
  { id: "q-1", at: "2026-12-14T01:00:00.000Z", rating: 3, correct: true },
] satisfies Activity[];

let database: CramFlowDatabase;
let store: ReturnType<typeof localStore>;

beforeEach(async () => {
  database = new CramFlowDatabase(`cramflow-test-${Math.random()}`);
  store = localStore(database);
});

test("returns null when the owner has no snapshot", async () => {
  expect(await store.read("user-a")).toBeNull();
});

test("round-trips a snapshot without leaking local fields", async () => {
  await store.write(
    "user-a",
    { banks: [bank], questions: [question], activity, wrongThreshold: 3 },
    1000,
  );
  const snapshot = await store.read("user-a");
  expect(snapshot).toEqual({
    banks: [bank],
    questions: [question],
    activity,
    wrongThreshold: 3,
    syncedAt: 1000,
  });
});

test("rewriting replaces rows instead of duplicating them", async () => {
  await store.write("user-a", {
    banks: [bank],
    questions: [question],
    activity,
    wrongThreshold: 2,
  });
  await store.write("user-a", {
    banks: [bank],
    questions: [question],
    activity,
    wrongThreshold: 2,
  });
  expect(await database.banks.count()).toBe(1);
  expect(await database.questions.count()).toBe(1);
  expect(await database.activity.count()).toBe(1);
});

test("preserves bank order from the server response", async () => {
  const second = { ...bank, id: "bank-2", name: "操作系统" };
  await store.write("user-a", {
    banks: [bank, second],
    questions: [],
    activity: [],
    wrongThreshold: 2,
  });
  const snapshot = await store.read("user-a");
  expect(snapshot?.banks.map((item) => item.id)).toEqual(["bank-1", "bank-2"]);
});

test("stores an empty snapshot instead of reporting none", async () => {
  await store.write("user-a", {
    banks: [],
    questions: [],
    activity: [],
    wrongThreshold: 2,
  });
  expect(await store.read("user-a")).toMatchObject({
    banks: [],
    questions: [],
    activity: [],
  });
});

test("clearing one owner keeps other owners intact", async () => {
  await store.write("user-a", {
    banks: [bank],
    questions: [question],
    activity,
    wrongThreshold: 2,
  });
  await store.write("user-b", {
    banks: [{ ...bank, id: "bank-2" }],
    questions: [],
    activity: [],
    wrongThreshold: 2,
  });
  expect(await store.read("user-b")).not.toBeNull();
  await store.clear("user-a");
  expect(await store.read("user-a")).toBeNull();
  const snapshot = await store.read("user-b");
  expect(snapshot?.banks.map((item) => item.id)).toEqual(["bank-2"]);
});
