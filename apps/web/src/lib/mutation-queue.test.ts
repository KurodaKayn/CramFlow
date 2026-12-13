import { beforeEach, expect, test, vi } from "vitest";
import {
  CramFlowDatabase,
  localStore,
  type PendingMutation,
} from "@/lib/local-db";
import { createMutationQueue, mergeMutation } from "@/lib/mutation-queue";

function mutation(patch: Partial<PendingMutation> = {}): PendingMutation {
  return {
    owner: "user-a",
    entity: "question",
    entityId: "q-1",
    op: "update",
    payload: {},
    createdAt: 1,
    retryCount: 0,
    ...patch,
  };
}

test("appends mutations for different entities", () => {
  const queue = mergeMutation([mutation()], mutation({ entityId: "q-2" }));
  expect(queue).toHaveLength(2);
});

test("merges consecutive updates into one patch", () => {
  const queue = mergeMutation(
    [mutation({ payload: { stem: "A" } })],
    mutation({ payload: { explanation: "B" } }),
  );
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({
    op: "update",
    payload: { stem: "A", explanation: "B" },
  });
});

test("keeps a pending create and applies late edits to it", () => {
  const queue = mergeMutation(
    [mutation({ op: "create", payload: { stem: "A" } })],
    mutation({ payload: { explanation: "B" } }),
  );
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({
    op: "create",
    payload: { stem: "A", explanation: "B" },
  });
});

test("drops a create that is deleted before it was sent", () => {
  const queue = mergeMutation(
    [mutation({ op: "create" })],
    mutation({ op: "delete" }),
  );
  expect(queue).toHaveLength(0);
});

test("downgrades an update to a delete", () => {
  const queue = mergeMutation([mutation()], mutation({ op: "delete" }));
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({ op: "delete", payload: {} });
});

test("keeps a delete even when more edits arrive", () => {
  const queue = mergeMutation(
    [mutation({ op: "delete" })],
    mutation({ payload: { stem: "A" } }),
  );
  expect(queue).toHaveLength(1);
  expect(queue[0].op).toBe("delete");
});

test("merges in place without reordering other entities", () => {
  const queue = mergeMutation(
    [
      mutation({ entity: "bank", entityId: "b-1", op: "create" }),
      mutation({ entityId: "q-1", op: "create" }),
    ],
    mutation({ entity: "bank", entityId: "b-1", payload: { name: "改名" } }),
  );
  expect(queue.map((item) => item.entityId)).toEqual(["b-1", "q-1"]);
});

test("a new edit resets the retry count", () => {
  const queue = mergeMutation(
    [mutation({ retryCount: 3 })],
    mutation({ payload: { stem: "B" } }),
  );
  expect(queue[0].retryCount).toBe(0);
});

test("a new edit also revives a pending delete", () => {
  const queue = mergeMutation(
    [mutation({ op: "delete", retryCount: 3 })],
    mutation({ payload: { stem: "B" } }),
  );
  expect(queue[0]).toMatchObject({ op: "delete", retryCount: 0 });
});

let database: CramFlowDatabase;
let store: ReturnType<typeof localStore>;

beforeEach(() => {
  database = new CramFlowDatabase(`cramflow-queue-${Math.random()}`);
  store = localStore(database);
});

test("enqueue persists one merged row per entity", async () => {
  const send = vi.fn(async () => {});
  const queue = createMutationQueue(store, send);
  await queue.enqueue(mutation({ payload: { stem: "A" } }));
  const [first] = await store.pendingMutations("user-a");
  await queue.enqueue(mutation({ payload: { explanation: "B" } }));
  const pending = await store.pendingMutations("user-a");
  expect(pending).toHaveLength(1);
  expect(pending[0].payload).toEqual({ stem: "A", explanation: "B" });
  expect(pending[0].seq).toBe(first.seq);
  expect(await store.pendingCount("user-a")).toBe(1);
});

test("flush sends mutations in order and clears them", async () => {
  const sent: string[] = [];
  const queue = createMutationQueue(store, async (item) => {
    sent.push(item.entityId);
  });
  await queue.enqueue(mutation({ entityId: "q-1" }));
  await queue.enqueue(mutation({ entityId: "q-2" }));
  const result = await queue.flush("user-a");
  expect(result).toEqual({ synced: 2, failed: 0 });
  expect(sent).toEqual(["q-1", "q-2"]);
  expect(await store.pendingCount("user-a")).toBe(0);
});

test("flush stops at the first failure and records a retry", async () => {
  const queue = createMutationQueue(store, async () => {
    throw new Error("offline");
  });
  await queue.enqueue(mutation({ entityId: "q-1" }));
  await queue.enqueue(mutation({ entityId: "q-2" }));
  const result = await queue.flush("user-a");
  expect(result).toEqual({ synced: 0, failed: 1 });
  const pending = await store.pendingMutations("user-a");
  expect(pending).toHaveLength(2);
  expect(pending[0].retryCount).toBe(1);
  expect(pending[1].retryCount).toBe(0);
});

test("keeps edits that arrive while a mutation is in flight", async () => {
  let queue: ReturnType<typeof createMutationQueue>;
  queue = createMutationQueue(store, async () => {
    await queue.enqueue(mutation({ payload: { stem: "B" } }));
  });
  await queue.enqueue(mutation({ payload: { stem: "A" } }));
  const result = await queue.flush("user-a");
  expect(result).toEqual({ synced: 1, failed: 0 });
  const pending = await store.pendingMutations("user-a");
  expect(pending).toHaveLength(1);
  expect(pending[0].payload).toEqual({ stem: "B" });
});

test("keeps exhausted mutations instead of dropping them", async () => {
  const sent: string[] = [];
  const queue = createMutationQueue(store, async (item) => {
    sent.push(item.entityId);
  });
  await queue.enqueue(mutation({ entityId: "q-1", retryCount: 3 }));
  await queue.enqueue(mutation({ entityId: "q-2" }));
  const result = await queue.flush("user-a", { maxRetries: 3 });
  expect(result).toEqual({ synced: 1, failed: 1 });
  expect(sent).toEqual(["q-2"]);
  const pending = await store.pendingMutations("user-a");
  expect(pending.map((item) => item.entityId)).toEqual(["q-1"]);
});

test("a permanently rejected mutation does not block later work", async () => {
  const sent: string[] = [];
  const queue = createMutationQueue(store, async (item) => {
    if (item.entityId === "q-1") {
      const error = new Error("项目不存在") as Error & { status?: number };
      error.status = 404;
      throw error;
    }
    sent.push(item.entityId);
  });
  await queue.enqueue(mutation({ entityId: "q-1" }));
  await queue.enqueue(mutation({ entityId: "q-2" }));
  const result = await queue.flush("user-a");
  expect(result).toEqual({ synced: 1, failed: 1 });
  expect(sent).toEqual(["q-2"]);
  const pending = await store.pendingMutations("user-a");
  expect(pending.map((item) => item.entityId)).toEqual(["q-1"]);
  expect(pending[0].retryCount).toBe(1);
});
