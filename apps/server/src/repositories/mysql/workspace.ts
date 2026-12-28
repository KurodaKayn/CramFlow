import { and, asc, eq } from "drizzle-orm";
import {
  acquireConnection,
  retryDatabaseRead,
  timeAuth,
  type Database,
} from "../../libs/database";
import { connectionDatabase, database } from "./client";
import { modelConfigs, preferences, projects, users } from "./schema";

async function authSql<T>(
  db: Database,
  stage: string,
  run: (conn: import("mysql2/promise").PoolConnection) => Promise<T>,
) {
  const conn = await timeAuth(`${stage}.acquire`, () => acquireConnection(db));
  try {
    return await timeAuth(`${stage}.sql`, () => run(conn));
  } finally {
    conn.release();
  }
}

export async function migrate(db: Database) {
  await db.execute(`CREATE TABLE IF NOT EXISTS preferences (
    user_id VARCHAR(36) PRIMARY KEY, wrong_threshold INT NOT NULL DEFAULT 2
  )`);
  await db.execute(`CREATE TABLE IF NOT EXISTS model_configs (
    id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL,
    provider VARCHAR(32) NOT NULL, model VARCHAR(128) NOT NULL,
    base_url VARCHAR(500) NOT NULL, api_key TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (user_id)
  )`);
  await db.execute(`CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL, password_hash VARCHAR(256) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await db.execute(`CREATE TABLE IF NOT EXISTS projects (
    id VARCHAR(64) PRIMARY KEY, user_id VARCHAR(36) NOT NULL,
    data JSON NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (user_id)
  )`);
}

export function workspaceRepository(db: Database) {
  const query = database(db);
  return {
    async preferences(userId: string) {
      const rows = await retryDatabaseRead(() =>
        query.select().from(preferences).where(eq(preferences.userId, userId)),
      );
      return { wrongThreshold: rows[0]?.wrongThreshold ?? 2 };
    },
    async setPreferences(userId: string, threshold: number) {
      await query
        .insert(preferences)
        .values({ userId, wrongThreshold: threshold })
        .onDuplicateKeyUpdate({ set: { wrongThreshold: threshold } });
      return { wrongThreshold: threshold };
    },
    async userByEmail(email: string) {
      return authSql(db, "userByEmail", async (conn) => {
        const [row] = await connectionDatabase(conn)
          .select({
            id: users.id,
            email: users.email,
            name: users.name,
            password_hash: users.passwordHash,
          })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        return row;
      });
    },
    async createUser(id: string, email: string, name: string, hash: string) {
      await query.insert(users).values({ id, email, name, passwordHash: hash });
    },
    async userExists(userId: string) {
      const rows = await retryDatabaseRead(() =>
        query
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1),
      );
      return Boolean(rows[0]);
    },
    async deleteAccount(userId: string) {
      await Promise.all([
        query.delete(preferences).where(eq(preferences.userId, userId)),
        query.delete(modelConfigs).where(eq(modelConfigs.userId, userId)),
        query.delete(projects).where(eq(projects.userId, userId)),
        query.delete(users).where(eq(users.id, userId)),
      ]);
    },
    async projects(userId: string) {
      const rows = await retryDatabaseRead(() =>
        query
          .select({ data: projects.data })
          .from(projects)
          .where(eq(projects.userId, userId))
          .orderBy(asc(projects.createdAt), asc(projects.id)),
      );
      return rows.map((row) =>
        typeof row.data === "string" ? JSON.parse(row.data) : row.data,
      );
    },
    async project(userId: string, id: string) {
      const rows = await retryDatabaseRead(() =>
        query
          .select({ data: projects.data })
          .from(projects)
          .where(and(eq(projects.id, id), eq(projects.userId, userId)))
          .limit(1),
      );
      const data = rows[0]?.data;
      return typeof data === "string" ? JSON.parse(data) : data;
    },
    async createProject(userId: string, data: { id: string }) {
      await query.insert(projects).values({ id: data.id, userId, data });
    },
    async createProjects(userId: string, data: Array<{ id: string }>) {
      if (!data.length) return;
      await query.insert(projects).values(
        data.map((item) => ({
          id: item.id,
          userId,
          data: item as { id: string; [key: string]: unknown },
        })),
      );
    },
    async updateProject(userId: string, id: string, data: unknown) {
      await query
        .update(projects)
        .set({ data: data as { id: string; [key: string]: unknown } })
        .where(and(eq(projects.id, id), eq(projects.userId, userId)));
    },
    async deleteProject(userId: string, id: string) {
      await query
        .delete(projects)
        .where(and(eq(projects.id, id), eq(projects.userId, userId)));
    },
    async modelConfigs(userId: string) {
      const rows = await retryDatabaseRead(() =>
        query
          .select({
            id: modelConfigs.id,
            provider: modelConfigs.provider,
            model: modelConfigs.model,
            baseUrl: modelConfigs.baseUrl,
          })
          .from(modelConfigs)
          .where(eq(modelConfigs.userId, userId))
          .orderBy(asc(modelConfigs.createdAt), asc(modelConfigs.id)),
      );
      return rows;
    },
    async saveModelConfig(
      userId: string,
      config: {
        id: string;
        provider: string;
        model: string;
        baseUrl: string;
        apiKey: string;
      },
    ) {
      await query
        .insert(modelConfigs)
        .values({
          id: config.id,
          userId,
          provider: config.provider,
          model: config.model,
          baseUrl: config.baseUrl,
          apiKey: config.apiKey,
        })
        .onDuplicateKeyUpdate({
          set: {
            provider: config.provider,
            model: config.model,
            baseUrl: config.baseUrl,
            apiKey: config.apiKey,
          },
        });
    },
    async deleteModelConfig(userId: string, id: string) {
      await query
        .delete(modelConfigs)
        .where(and(eq(modelConfigs.id, id), eq(modelConfigs.userId, userId)));
    },
    async modelConfig(userId: string, id: string) {
      const rows = await retryDatabaseRead(() =>
        query
          .select({
            provider: modelConfigs.provider,
            model: modelConfigs.model,
            baseUrl: modelConfigs.baseUrl,
            apiKey: modelConfigs.apiKey,
          })
          .from(modelConfigs)
          .where(and(eq(modelConfigs.id, id), eq(modelConfigs.userId, userId)))
          .limit(1),
      );
      return rows[0];
    },
  };
}
export type WorkspaceRepository = ReturnType<typeof workspaceRepository>;
