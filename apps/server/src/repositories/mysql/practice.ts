import { and, eq, sql } from "drizzle-orm";
import {
  acquireConnection,
  retryDatabaseRead,
  type Database,
} from "../../libs/database";
import type { Practice } from "../../types/practice";
import { connectionDatabase, database } from "./client";
import { practiceSessions } from "./schema";

export async function migratePractice(db: Database) {
  await db.execute(`CREATE TABLE IF NOT EXISTS practice_sessions (
    id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, data JSON NOT NULL, INDEX (user_id)
  )`);
}

export function practiceRepository(db: Database) {
  const query = database(db);
  return {
    async list(userId: string) {
      const rows = await retryDatabaseRead(() =>
        query
          .select({ data: practiceSessions.data })
          .from(practiceSessions)
          .where(eq(practiceSessions.userId, userId)),
      );
      return rows.map(
        (row) =>
          (typeof row.data === "string"
            ? JSON.parse(row.data)
            : row.data) as Practice,
      );
    },
    async create(userId: string, session: Practice) {
      await query.insert(practiceSessions).values({
        id: session.id,
        userId,
        data: session,
      });
    },
    async removeBank(userId: string, bankId: string) {
      await query
        .delete(practiceSessions)
        .where(
          and(
            eq(practiceSessions.userId, userId),
            sql`JSON_UNQUOTE(JSON_EXTRACT(${practiceSessions.data}, '$.bankId')) = ${bankId}`,
          ),
        );
    },
    async removeUser(userId: string) {
      await query
        .delete(practiceSessions)
        .where(eq(practiceSessions.userId, userId));
    },
    async change(
      userId: string,
      id: string,
      change: (session: Practice) => void,
    ) {
      const connection = await acquireConnection(db);
      try {
        await connection.beginTransaction();
        const transactionQuery = connectionDatabase(connection);
        const rows = await transactionQuery
          .select({ data: practiceSessions.data })
          .from(practiceSessions)
          .where(
            and(
              eq(practiceSessions.userId, userId),
              eq(practiceSessions.id, id),
            ),
          )
          .for("update");
        if (!rows[0]) {
          await connection.rollback();
          return undefined;
        }
        const storedData = rows[0].data;
        const session = (
          typeof storedData === "string" ? JSON.parse(storedData) : storedData
        ) as Practice;
        change(session);
        await transactionQuery
          .update(practiceSessions)
          .set({ data: session })
          .where(
            and(
              eq(practiceSessions.id, id),
              eq(practiceSessions.userId, userId),
            ),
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
