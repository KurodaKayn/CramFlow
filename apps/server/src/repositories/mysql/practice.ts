import type { RowDataPacket } from "mysql2";
import {
  acquireConnection,
  retryDatabaseRead,
  type Database,
} from "../../libs/database";
import type { Practice } from "../../types/practice";

export async function migratePractice(db: Database) {
  await db.execute(`CREATE TABLE IF NOT EXISTS practice_sessions (
    id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, data JSON NOT NULL, INDEX (user_id)
  )`);
}
const decode = (row: RowDataPacket): Practice =>
  typeof row.data === "string" ? JSON.parse(row.data) : row.data;
export function practiceRepository(db: Database) {
  return {
    async list(userId: string) {
      const [rows] = await retryDatabaseRead(() =>
        db.execute<RowDataPacket[]>(
          "SELECT data FROM practice_sessions WHERE user_id = ?",
          [userId],
        ),
      );
      return rows.map(decode);
    },
    async create(userId: string, session: Practice) {
      await db.execute(
        "INSERT INTO practice_sessions (id, user_id, data) VALUES (?, ?, ?)",
        [session.id, userId, JSON.stringify(session)],
      );
    },
    async change(
      userId: string,
      id: string,
      change: (session: Practice) => void,
    ) {
      const connection = await acquireConnection(db);
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute<RowDataPacket[]>(
          "SELECT data FROM practice_sessions WHERE user_id = ? AND id = ? FOR UPDATE",
          [userId, id],
        );
        if (!rows[0]) {
          await connection.rollback();
          return undefined;
        }
        const session = decode(rows[0]);
        change(session);
        await connection.execute(
          "UPDATE practice_sessions SET data = ? WHERE id = ? AND user_id = ?",
          [JSON.stringify(session), id, userId],
        );
        await connection.commit();
        return session;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}
export type PracticeRepository = ReturnType<typeof practiceRepository>;
