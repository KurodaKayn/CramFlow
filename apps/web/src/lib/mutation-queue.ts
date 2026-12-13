import type { localStore, PendingMutation } from "@/lib/local-db";

type LocalStore = ReturnType<typeof localStore>;

export type SendMutation = (mutation: PendingMutation) => Promise<void>;

function sameTarget(a: PendingMutation, b: PendingMutation) {
  return (
    a.owner === b.owner && a.entity === b.entity && a.entityId === b.entityId
  );
}

function combine(
  current: PendingMutation,
  next: PendingMutation,
): PendingMutation | null {
  // 新的编辑意味着用户重试意愿，重试计数归零
  const retryCount = next.retryCount;
  if (current.op === "delete") return { ...current, retryCount };
  if (next.op === "delete") {
    // 尚未上传的创建直接撤销，否则降级为删除
    return current.op === "create"
      ? null
      : { ...current, op: "delete", payload: {}, retryCount };
  }
  if (current.op === "create") {
    return {
      ...current,
      payload: { ...current.payload, ...next.payload },
      retryCount,
    };
  }
  return {
    ...current,
    op: "update",
    payload: { ...current.payload, ...next.payload },
    retryCount,
  };
}

export function mergeMutation(
  queue: PendingMutation[],
  next: PendingMutation,
): PendingMutation[] {
  const index = queue.findIndex((item) => sameTarget(item, next));
  if (index === -1) return [...queue, next];
  const merged = combine(queue[index], next);
  if (!merged) return queue.filter((_, position) => position !== index);
  // 合并结果留在原位置，避免打乱跨实体的依赖顺序
  return queue.map((item, position) => (position === index ? merged : item));
}

export function createMutationQueue(store: LocalStore, send: SendMutation) {
  return {
    async enqueue(mutation: PendingMutation): Promise<void> {
      await store.mutateQueue(mutation.owner, (pending) =>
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
          // 重试耗尽的条目移出队列，避免永久阻塞后续同步
          await store.dropMutation(mutation.seq);
          failed += 1;
          continue;
        }
        try {
          await send(mutation);
        } catch {
          await store.markRetry(mutation.seq);
          failed += 1;
          // 保持顺序，后续操作等本轮失败项成功后再执行
          break;
        }
        synced += 1;
        await store.dropMutationIfUnchanged(mutation.seq, mutation);
      }
      return { synced, failed };
    },
  };
}
