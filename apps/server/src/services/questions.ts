import { randomUUID, createHash } from "node:crypto";
import { questionSchema, questionIdentity } from "@cramflow/shared";
import { z } from "zod";
import type {
  QuestionRepository,
  WorkspaceRepository,
} from "../repositories/interfaces";
import { InputError } from "./workspace";

export function parseQuestion(input: unknown) {
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success)
    throw new InputError(
      parsed.error.issues.map((issue) => issue.message).join("；"),
    );
  return parsed.data;
}
const fingerprint = (q: ReturnType<typeof parseQuestion>) =>
  createHash("sha256").update(questionIdentity(q)).digest("hex");
export function questionService(
  repo: QuestionRepository,
  workspace: WorkspaceRepository,
) {
  return {
    async import(userId: string, bankId: string, input: unknown) {
      if (!(await workspace.project(userId, bankId)))
        throw new InputError("error.project_not_found", 404);
      const batch = z.array(z.unknown()).min(1).max(5000).safeParse(input);
      if (!batch.success) throw new InputError("error.batch_limit");
      const parsed = batch.data.map(parseQuestion);
      let imported = 0;
      for (const q of parsed) {
        const id = randomUUID();
        const data = {
          ...q,
          id,
          bankId,
          mastery: 0,
          status: "unseen",
          wrongCount: 0,
          correctStreak: 0,
        };
        if (await repo.insert(userId, bankId, id, fingerprint(q), data))
          imported++;
      }
      return { imported, skipped: batch.data.length - imported };
    },
    async update(userId: string, id: string, input: unknown) {
      const old = await repo.get(userId, id);
      if (!old) throw new InputError("error.question_not_found", 404);
      const q = parseQuestion(input);
      const data = { ...old, ...q };
      try {
        await repo.update(userId, id, fingerprint(q), data);
      } catch (error) {
        if ((error as { code?: string }).code === "ER_DUP_ENTRY")
          throw new InputError("error.duplicate_question", 409);
        throw error;
      }
      return data;
    },
  };
}
