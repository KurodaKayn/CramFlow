import { beforeEach, expect, test } from "vitest";
import { CramFlowDatabase, localStore, queueSignature } from "@/lib/local-db";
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
  // id 倒序排列，若退化为按 id 排序会得到 ["bank-2", "bank-9"]
  const first = { ...bank, id: "bank-9" };
  const second = { ...bank, id: "bank-2", name: "操作系统" };
  await store.write("user-a", {
    banks: [first, second],
    questions: [],
    activity: [],
    wrongThreshold: 2,
  });
  const snapshot = await store.read("user-a");
  expect(snapshot?.banks.map((item) => item.id)).toEqual(["bank-9", "bank-2"]);
});

test("stores an empty snapshot instead of reporting none", async () => {
  await store.write(
    "user-a",
    { banks: [], questions: [], activity: [], wrongThreshold: 2 },
    2000,
  );
  expect(await store.read("user-a")).toEqual({
    banks: [],
    questions: [],
    activity: [],
    wrongThreshold: 2,
    syncedAt: 2000,
  });
  expect(await database.meta.count()).toBe(1);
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
  expect(await database.meta.count()).toBe(1);
  const snapshot = await store.read("user-b");
  expect(snapshot?.banks.map((item) => item.id)).toEqual(["bank-2"]);
  expect(await store.pendingCount("user-b")).toBe(0);
  expect((await store.read("user-b"))?.wrongThreshold).toBe(2);
});

test("putBank keeps positions and appends new banks", async () => {
  await store.write("user-a", {
    banks: [bank],
    questions: [],
    activity: [],
    wrongThreshold: 2,
  });
  await store.putBank("user-a", { ...bank, id: "bank-2", name: "操作系统" });
  await store.putBank("user-a", { ...bank, name: "改名后的网络" });
  const snapshot = await store.read("user-a");
  expect(snapshot?.banks.map((item) => [item.id, item.name])).toEqual([
    ["bank-1", "改名后的网络"],
    ["bank-2", "操作系统"],
  ]);
});

test("put and remove keep questions consistent", async () => {
  await store.write("user-a", {
    banks: [bank],
    questions: [],
    activity: [],
    wrongThreshold: 2,
  });
  await store.putQuestion("user-a", question);
  await store.putQuestion("user-a", { ...question, id: "q-2" });
  expect((await store.read("user-a"))?.questions).toHaveLength(2);
  await store.removeQuestion("user-a", "q-1");
  expect(
    (await store.read("user-a"))?.questions.map((item) => item.id),
  ).toEqual(["q-2"]);
  await store.removeBank("user-a", "bank-1");
  const snapshot = await store.read("user-a");
  expect(snapshot?.banks).toEqual([]);
  expect(snapshot?.questions).toEqual([]);
});

test("setWrongThreshold updates only the preferences row", async () => {
  await store.write("user-a", {
    banks: [],
    questions: [],
    activity: [],
    wrongThreshold: 2,
  });
  await store.setWrongThreshold("user-a", 5);
  expect((await store.read("user-a"))?.wrongThreshold).toBe(5);
});

function pending(owner: string, entityId: string) {
  return {
    owner,
    entity: "question" as const,
    entityId,
    op: "update" as const,
    payload: {},
    createdAt: 1,
    retryCount: 0,
  };
}

test("queues are isolated per owner and cleared with the owner", async () => {
  await store.mutateQueue("user-a", () => [pending("user-a", "q-1")]);
  await store.mutateQueue("user-b", () => [pending("user-b", "q-2")]);
  expect(await store.pendingCount("user-a")).toBe(1);
  expect(await store.pendingCount("user-b")).toBe(1);
  await store.clear("user-a");
  expect(await store.pendingCount("user-a")).toBe(0);
  expect(await store.pendingCount("user-b")).toBe(1);
});

test("mutateQueue applies the reducer inside one transaction", async () => {
  await store.mutateQueue("user-a", () => [
    pending("user-a", "q-1"),
    pending("user-a", "q-2"),
  ]);
  const reduced = await store.mutateQueue("user-a", (queue) =>
    queue.filter((item) => item.entityId !== "q-1"),
  );
  expect(reduced.map((item) => item.entityId)).toEqual(["q-2"]);
  expect(await store.pendingCount("user-a")).toBe(1);
});

test("removing every queued row for one owner spares the other", async () => {
  await store.mutateQueue("user-a", () => [pending("user-a", "q-1")]);
  await store.mutateQueue("user-b", () => [pending("user-b", "q-2")]);
  await store.mutateQueue("user-a", () => []);
  expect(await store.pendingCount("user-a")).toBe(0);
  expect(await store.pendingCount("user-b")).toBe(1);
});

test("refuses a snapshot write when the queue changed while fetching", async () => {
  await store.mutateQueue("user-a", () => [pending("user-a", "q-1")]);
  const signature = queueSignature(await store.pendingMutations("user-a"));
  // 模拟取数期间用户又编辑了一个题目
  await store.mutateQueue("user-a", (queue) => [
    ...queue,
    pending("user-a", "q-2"),
  ]);
  const snapshot = {
    banks: [bank],
    questions: [question],
    activity,
    wrongThreshold: 2,
  };
  expect(await store.writeIfQueueUnchanged("user-a", snapshot, signature)).toBe(
    false,
  );
  expect(await store.read("user-a")).toBeNull();

  const latest = queueSignature(await store.pendingMutations("user-a"));
  expect(await store.writeIfQueueUnchanged("user-a", snapshot, latest)).toBe(
    true,
  );
  expect((await store.read("user-a"))?.banks).toHaveLength(1);
});

test("replaceActivity leaves banks and questions untouched", async () => {
  await store.write("user-a", {
    banks: [bank],
    questions: [question],
    activity: [],
    wrongThreshold: 2,
  });
  await store.replaceActivity("user-a", activity);
  const snapshot = await store.read("user-a");
  expect(snapshot?.activity).toHaveLength(1);
  expect(snapshot?.banks).toHaveLength(1);
  expect(snapshot?.questions).toHaveLength(1);
});
