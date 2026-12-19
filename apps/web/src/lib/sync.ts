import { api } from "@/lib/api";
import type { PendingMutation } from "@/lib/local-db";
import { runtime } from "@/lib/runtime";
import { createMutationQueue } from "@/lib/mutation-queue";

export async function sendMutation(mutation: PendingMutation): Promise<void> {
  const { entity, entityId, op, payload } = mutation;
  if (entity === "bank") {
    if (op === "create") {
      await api("/projects", "POST", payload);
      return;
    }
    if (op === "update") {
      await api(`/projects/${entityId}`, "PATCH", payload);
      return;
    }
    await api(`/projects/${entityId}`, "DELETE", {});
    return;
  }
  if (entity === "question") {
    if (op === "create") {
      await api(`/projects/${String(payload.bankId)}/questions`, "POST", [
        payload,
      ]);
      return;
    }
    if (op === "update") {
      await api(`/questions/${entityId}`, "PATCH", payload);
      return;
    }
    await api(`/questions/${entityId}`, "DELETE", {});
    return;
  }
  if (op === "update") await api("/preferences", "PATCH", payload);
}

export const syncQueue = createMutationQueue(runtime.local, sendMutation);
