import type { PendingMutation } from "@/lib/local-db";
import type { LocalStoreAdapter as LocalStore } from "@/lib/runtime";

export type SendMutation = (mutation: PendingMutation) => Promise<void>;

function sameTarget(a: PendingMutation, b: PendingMutation) {
  return (
    a.owner === b.owner && a.entity === b.entity && a.entityId === b.entityId
  );
}

// 4xx（超时/限流除外）表示服务端明确拒绝，原样重试不会成功
function isPermanent(error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  return (
    typeof status === "number" &&
    status >= 400 &&
    status < 500 &&
    status !== 408 &&
    status !== 429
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
          // 重试耗尽的条目保留在队列里，不能静默丢掉用户的编辑
          failed += 1;
          continue;
        }
        try {
          await send(mutation);
        } catch (error) {
          await store.markRetry(mutation.seq);
          failed += 1;
          if (isPermanent(error)) {
            // 服务端明确拒绝，跳过这一条，别让它挡住后面的编辑
            continue;
          }
          // 暂时性失败：保持顺序，后续操作等下一轮再同步
          break;
        }
        synced += 1;
        await store.dropMutationIfUnchanged(mutation.seq, mutation);
      }
      return { synced, failed };
    },
  };
}
