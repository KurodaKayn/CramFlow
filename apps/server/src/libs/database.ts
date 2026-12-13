import mysql from "mysql2/promise";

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
    timezone: "Z",
  });
}
export type Database = ReturnType<typeof createDatabase>;
