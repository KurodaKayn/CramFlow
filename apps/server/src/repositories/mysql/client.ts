import { drizzle } from "drizzle-orm/mysql2";
import type { Pool, PoolConnection } from "mysql2/promise";
import { schema } from "./schema";

export const database = (pool: Pool) =>
  drizzle(pool, { schema, mode: "default" });
export const connectionDatabase = (connection: PoolConnection) =>
  drizzle(connection, { schema, mode: "default" });
