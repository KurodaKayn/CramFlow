import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { RowDataPacket } from "mysql2";
import { questionIdentity, questionSchema } from "@cramflow/shared";
import { createDatabase } from "./src/libs/database";
import { hashPassword, verifyPassword } from "./src/services/workspace";

const sql = await readFile(new URL("./seed.sql", import.meta.url), "utf8");
const statements = sql
  .trim()
  .split(/;\s*(?:\n|$)/)
  .filter(Boolean);
const password = randomBytes(15).toString("base64url");
const hash = await hashPassword(password);
const db = createDatabase();
const conn = await db.getConnection();
try {
  await conn.beginTransaction();
  for (const [index, statement] of statements.entries()) {
    await conn.execute(statement, index === 0 ? [hash] : []);
  }
  const [rows] = await conn.query<RowDataPacket[]>(`
    SELECT u.password_hash, p.id AS bank, q.id, q.fingerprint, q.data
    FROM users u JOIN projects p ON p.user_id = u.id
    JOIN questions q ON q.bank_id = p.id AND q.user_id = u.id
    WHERE u.email = 'test@cramflow.example'`);
  assert.equal(rows.length, 300);
  assert(await verifyPassword(password, rows[0].password_hash));
  const groups = new Map<string, number>();
  for (const row of rows) {
    const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    assert.equal(data.id, row.id);
    assert.equal(data.bankId, row.bank);
    const identity = questionIdentity(questionSchema.parse(data));
    assert.equal(
      createHash("sha256").update(identity).digest("hex"),
      row.fingerprint,
    );
    const key = `${row.bank}:${data.type}`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  assert.equal(groups.size, 30);
  for (const size of groups.values()) assert.equal(size, 10);
  if (process.argv.includes("--apply")) {
    await conn.commit();
    console.log("测试账号 test@cramflow.example 的登录密码：", password);
  } else {
    await conn.rollback();
    console.log("已验证 6 个题库、300 道题，预演已回滚。");
  }
} catch (error) {
  await conn.rollback();
  throw error;
} finally {
  conn.release();
  await db.end();
}
