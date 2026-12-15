import type { RowDataPacket } from "mysql2";
import { retryDatabaseRead, type Database } from "../../libs/database";

export async function migrateQuestions(db: Database) {
  await db.execute(`CREATE TABLE IF NOT EXISTS questions (
    id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, bank_id VARCHAR(64) NOT NULL,
    fingerprint CHAR(64) NOT NULL, data JSON NOT NULL,
    UNIQUE KEY exact_question (bank_id, fingerprint), INDEX (user_id)
  )`);
}
const decode = (row: RowDataPacket) =>
  typeof row.data === "string" ? JSON.parse(row.data) : row.data;
export function questionRepository(db: Database) {
  return {
    async list(userId: string) {
      const [rows] = await retryDatabaseRead(() =>
        db.execute<RowDataPacket[]>(
          "SELECT data FROM questions WHERE user_id = ? ORDER BY id",
          [userId],
        ),
      );
      return rows.map(decode);
    },
    async get(userId: string, id: string) {
      const [rows] = await retryDatabaseRead(() =>
        db.execute<RowDataPacket[]>(
          "SELECT data FROM questions WHERE user_id = ? AND id = ?",
          [userId, id],
        ),
      );
      return rows[0] ? decode(rows[0]) : undefined;
    },
    async insert(
      userId: string,
      bankId: string,
      id: string,
      fingerprint: string,
      data: unknown,
    ) {
      try {
        await db.execute(
          "INSERT INTO questions (id, user_id, bank_id, fingerprint, data) VALUES (?, ?, ?, ?, ?)",
          [id, userId, bankId, fingerprint, JSON.stringify(data)],
        );
        return true;
      } catch (error) {
        if ((error as { code?: string }).code === "ER_DUP_ENTRY") return false;
        throw error;
      }
    },
    async update(
      userId: string,
      id: string,
      fingerprint: string,
      data: unknown,
    ) {
      await db.execute(
        "UPDATE questions SET fingerprint = ?, data = ? WHERE id = ? AND user_id = ?",
        [fingerprint, JSON.stringify(data), id, userId],
      );
    },
    async remove(userId: string, id: string) {
      await db.execute("DELETE FROM questions WHERE id = ? AND user_id = ?", [
        id,
        userId,
      ]);
    },
    async removeBank(userId: string, bankId: string) {
      await db.execute(
        "DELETE FROM questions WHERE bank_id = ? AND user_id = ?",
        [bankId, userId],
      );
    },
  };
}
export type QuestionRepository = ReturnType<typeof questionRepository>;
