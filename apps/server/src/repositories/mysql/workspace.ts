import type { RowDataPacket } from "mysql2";
import type { Database } from "../../libs/database";

export async function migrate(db: Database) {
  await db.execute(`CREATE TABLE IF NOT EXISTS preferences (
    user_id VARCHAR(36) PRIMARY KEY, wrong_threshold INT NOT NULL DEFAULT 2
  )`);
  await db.execute(`CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL, password_hash VARCHAR(256) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await db.execute(`CREATE TABLE IF NOT EXISTS sessions (
    token_hash CHAR(64) PRIMARY KEY, user_id VARCHAR(36) NOT NULL,
    expires_at DATETIME NOT NULL, INDEX (user_id)
  )`);
  await db.execute(`CREATE TABLE IF NOT EXISTS projects (
    id VARCHAR(64) PRIMARY KEY, user_id VARCHAR(36) NOT NULL,
    data JSON NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (user_id)
  )`);
}

export function workspaceRepository(db: Database) {
  return {
    async preferences(userId: string) {
      const [rows] = await db.execute<RowDataPacket[]>(
        "SELECT wrong_threshold FROM preferences WHERE user_id = ?",
        [userId],
      );
      return { wrongThreshold: Number(rows[0]?.wrong_threshold ?? 2) };
    },
    async setPreferences(userId: string, threshold: number) {
      await db.execute(
        "INSERT INTO preferences (user_id, wrong_threshold) VALUES (?, ?) ON DUPLICATE KEY UPDATE wrong_threshold = ?",
        [userId, threshold, threshold],
      );
      return { wrongThreshold: threshold };
    },
    async userByEmail(email: string) {
      const [rows] = await db.execute<RowDataPacket[]>(
        "SELECT * FROM users WHERE email = ?",
        [email],
      );
      return rows[0] as
        | { id: string; email: string; name: string; password_hash: string }
        | undefined;
    },
    async createUser(id: string, email: string, name: string, hash: string) {
      await db.execute(
        "INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)",
        [id, email, name, hash],
      );
    },
    async createSession(hash: string, userId: string, expires: Date) {
      await db.execute(
        "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        [hash, userId, expires],
      );
    },
    async session(hash: string) {
      const [rows] = await db.execute<RowDataPacket[]>(
        `SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()`,
        [hash],
      );
      return rows[0] as { id: string; email: string; name: string } | undefined;
    },
    async deleteSession(hash: string) {
      await db.execute("DELETE FROM sessions WHERE token_hash = ?", [hash]);
    },
    async projects(userId: string) {
      const [rows] = await db.execute<RowDataPacket[]>(
        "SELECT data FROM projects WHERE user_id = ? ORDER BY created_at, id",
        [userId],
      );
      return rows.map((row) =>
        typeof row.data === "string" ? JSON.parse(row.data) : row.data,
      );
    },
    async project(userId: string, id: string) {
      const [rows] = await db.execute<RowDataPacket[]>(
        "SELECT data FROM projects WHERE id = ? AND user_id = ?",
        [id, userId],
      );
      const data = rows[0]?.data;
      return typeof data === "string" ? JSON.parse(data) : data;
    },
    async createProject(userId: string, data: { id: string }) {
      await db.execute(
        "INSERT INTO projects (id, user_id, data) VALUES (?, ?, ?)",
        [data.id, userId, JSON.stringify(data)],
      );
    },
    async updateProject(userId: string, id: string, data: unknown) {
      await db.execute(
        "UPDATE projects SET data = ? WHERE id = ? AND user_id = ?",
        [JSON.stringify(data), id, userId],
      );
    },
    async deleteProject(userId: string, id: string) {
      await db.execute("DELETE FROM projects WHERE id = ? AND user_id = ?", [
        id,
        userId,
      ]);
    },
  };
}
export type WorkspaceRepository = ReturnType<typeof workspaceRepository>;
