import mysql from "mysql2/promise";

export function databaseErrorCode(error: unknown): string | undefined {
  const current = error as { code?: string; cause?: unknown } | undefined;
  return (
    current?.code ?? (current?.cause as { code?: string } | undefined)?.code
  );
}

const retryableErrors = new Set([
  "PROTOCOL_CONNECTION_LOST",
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
]);

export async function retryDatabaseRead<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (attempt > 0 || !retryableErrors.has(databaseErrorCode(error) ?? ""))
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
}

export async function acquireConnection(db: Database) {
  return retryDatabaseRead(() => db.getConnection());
}

export async function timeAuth<T>(stage: string, run: () => Promise<T>) {
  const start = performance.now();
  try {
    return await run();
  } finally {
    if (process.env.NODE_ENV === "development")
      console.info(
        "auth.timing",
        stage,
        Math.round(performance.now() - start),
        "ms",
      );
  }
}

export function createDatabase() {
  return mysql.createPool({
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME ?? "cramflow",
    ssl:
      process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
    connectionLimit: 10,
    connectTimeout: 15_000,
    // mysql2 only schedules idle cleanup when maxIdle is below connectionLimit.
    maxIdle: 4,
    idleTimeout: 600_000,
    timezone: "Z",
  });
}
export type Database = ReturnType<typeof createDatabase>;
