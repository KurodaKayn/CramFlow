import { and, asc, eq } from "drizzle-orm";
import {
  databaseErrorCode,
  retryDatabaseRead,
  type Database,
} from "../../libs/database";
import { database } from "./client";
import { questions } from "./schema";
import type { Snapshot } from "../../types/practice";

export async function migrateQuestions(db: Database) {
  await db.execute(`CREATE TABLE IF NOT EXISTS questions (
    id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, bank_id VARCHAR(64) NOT NULL,
    fingerprint CHAR(64) NOT NULL, data JSON NOT NULL,
    UNIQUE KEY exact_question (bank_id, fingerprint), INDEX (user_id)
  )`);
}

export function questionRepository(db: Database) {
  const query = database(db);
  return {
    async list(userId: string) {
      const rows = await retryDatabaseRead(() =>
        query
          .select({ data: questions.data })
          .from(questions)
          .where(eq(questions.userId, userId))
          .orderBy(asc(questions.id)),
      );
      return rows.map((row) =>
        typeof row.data === "string" ? JSON.parse(row.data) : row.data,
      );
    },
    async get(userId: string, id: string) {
      const rows = await retryDatabaseRead(() =>
        query
          .select({ data: questions.data })
          .from(questions)
          .where(and(eq(questions.userId, userId), eq(questions.id, id)))
          .limit(1),
      );
      const data = rows[0]?.data;
      return typeof data === "string" ? JSON.parse(data) : data;
    },
    async insert(
      userId: string,
      bankId: string,
      id: string,
      fingerprint: string,
      data: unknown,
    ) {
      try {
        await query.insert(questions).values({
          id,
          userId,
          bankId,
          fingerprint,
          data: data as Snapshot,
        });
        return true;
      } catch (error) {
        if (databaseErrorCode(error) === "ER_DUP_ENTRY") return false;
        throw error;
      }
    },
    async insertMany(
      userId: string,
      items: Array<{
        id: string;
        bankId: string;
        fingerprint: string;
        data: unknown;
      }>,
    ) {
      if (!items.length) return;
      await query.insert(questions).values(
        items.map((item) => ({
          id: item.id,
          userId,
          bankId: item.bankId,
          fingerprint: item.fingerprint,
          data: item.data as Snapshot,
        })),
      );
    },
    async update(
      userId: string,
      id: string,
      fingerprint: string,
      data: unknown,
    ) {
      await query
        .update(questions)
        .set({ fingerprint, data: data as Snapshot })
        .where(and(eq(questions.id, id), eq(questions.userId, userId)));
    },
    async remove(userId: string, id: string) {
      await query
        .delete(questions)
        .where(and(eq(questions.id, id), eq(questions.userId, userId)));
    },
    async removeBank(userId: string, bankId: string) {
      await query
        .delete(questions)
        .where(and(eq(questions.bankId, bankId), eq(questions.userId, userId)));
    },
    async removeUser(userId: string) {
      await query.delete(questions).where(eq(questions.userId, userId));
    },
  };
}
export type QuestionRepository = ReturnType<typeof questionRepository>;
