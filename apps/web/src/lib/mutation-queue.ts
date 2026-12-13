import type { localStore, PendingMutation } from "@/lib/local-db";

type LocalStore = ReturnType<typeof localStore>;

export type SendMutation = (mutation: PendingMutation) => Promise<void>;

function sameTarget(a: PendingMutation, b: PendingMutation) {
  return (
    a.owner === b.owner && a.entity === b.entity && a.entityId === b.entityId
  );
}

function mergePayload(
  current: PendingMutation,
  next: PendingMutation,
): Record<string, unknown> {
  return { ...current.payload, ...next.payload };
}

function combine(
  current: PendingMutation,
  next: PendingMutation,
): PendingMutation | null {
  if (current.op === "delete") return current;
  if (next.op === "delete") {
    // 尚未上传的创建直接撤销，否则降级为删除
    return current.op === "create"
      ? null
      : { ...current, op: "delete", payload: {} };
  }
  if (current.op === "create") {
    return { ...current, payload: mergePayload(current, next) };
  }
  return { ...current, op: "update", payload: mergePayload(current, next) };
}

export function mergeMutation(
  queue: PendingMutation[],
  next: PendingMutation,
): PendingMutation[] {
  const index = queue.findIndex((item) => sameTarget(item, next));
  if (index === -1) return [...queue, next];
  const merged = combine(queue[index], next);
  const rest = queue.filter((_, position) => position !== index);
  return merged ? [...rest, merged] : rest;
}

export function createMutationQueue(store: LocalStore, send: SendMutation) {
  return {
    async enqueue(mutation: PendingMutation): Promise<void> {
      const pending = await store.pendingMutations(mutation.owner);
      await store.replaceMutations(
        mutation.owner,
        mergeMutation(pending, mutation),
      );
    },

    async flush(
      owner: string,
      options: { maxRetries?: number } = {},
    ): Promise<{ synced: number; failed: number }> {
      const maxRetries = options.maxRetries ?? 3;
      const pending = await store.pendingMutations(owner);
      let synced = 0;
      let failed = 0;
      for (const mutation of pending) {
        if (mutation.seq === undefined) continue;
        if (mutation.retryCount >= maxRetries) {
          failed += 1;
          break;
        }
        try {
          await send(mutation);
          await store.dropMutation(mutation.seq);
          synced += 1;
        } catch {
          await store.markRetry(mutation.seq);
          failed += 1;
          // 保持顺序，后续操作等本轮失败项成功后再执行
          break;
        }
      }
      return { synced, failed };
    },
  };
}
