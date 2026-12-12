import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import type { WorkspaceRepository } from "../repositories/interfaces";

const scrypt = promisify(scryptCallback);
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export class InputError extends Error {
  constructor(
    message: string,
    public status: 400 | 401 | 404 | 409 | 502 = 400,
  ) {
    super(message);
  }
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${key.toString("hex")}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [salt, hex] = stored.split(":");
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return timingSafeEqual(key, Buffer.from(hex, "hex"));
}
export function credentials(input: Record<string, unknown>, register: boolean) {
  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    throw new InputError("请输入有效的邮箱");
  if (password.length < 8 || password.length > 128)
    throw new InputError("密码需为 8–128 位");
  if (register && (!name || name.length > 80))
    throw new InputError("称呼需为 1–80 字");
  return { email, password, name };
}
export function projectInput(input: Record<string, unknown>) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  const examDate = typeof input.examDate === "string" ? input.examDate : "";
  const targetScore = input.targetScore;
  if (!name || name.length > 100 || description.length > 2000)
    throw new InputError("项目名称需为 1–100 字，描述不超过 2000 字");
  if (examDate) {
    const date = new Date(`${examDate}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(examDate) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== examDate
    )
      throw new InputError("考试日期格式无效");
  }
  if (
    targetScore !== undefined &&
    (!Number.isInteger(targetScore) ||
      (targetScore as number) < 1 ||
      (targetScore as number) > 100)
  )
    throw new InputError("目标分数需为 1–100 的整数");
  const color =
    typeof input.color === "string" && /^#[0-9a-f]{6}$/i.test(input.color)
      ? input.color
      : "#9a7448";
  return {
    name,
    description,
    color,
    examDate,
    ...(targetScore === undefined ? {} : { targetScore }),
  };
}
export function workspaceService(repo: WorkspaceRepository) {
  return {
    async authenticate(input: Record<string, unknown>, register: boolean) {
      const { email, password, name } = credentials(input, register);
      let user:
        | { id: string; email: string; name: string; password_hash?: string }
        | undefined = (await repo.userByEmail(email)) as
        | { id: string; email: string; name: string; password_hash: string }
        | undefined;
      if (register) {
        if (user) throw new InputError("邮箱已注册", 409);
        const id = randomUUID();
        try {
          await repo.createUser(id, email, name, await hashPassword(password));
        } catch (error) {
          if ((error as { code?: string }).code === "ER_DUP_ENTRY")
            throw new InputError("邮箱已注册", 409);
          throw error;
        }
        user = { id, email, name };
      } else if (
        !user ||
        !(await verifyPassword(password, user.password_hash!))
      ) {
        throw new InputError("邮箱或密码错误", 401);
      }
      const token = randomBytes(32).toString("hex");
      await repo.createSession(
        tokenHash(token),
        user!.id,
        new Date(Date.now() + 30 * 86400000),
      );
      return {
        token,
        user: { id: user!.id as string, email, name: user!.name as string },
      };
    },
    async createProject(userId: string, input: Record<string, unknown>) {
      const data = {
        id: randomUUID(),
        code: "PROJECT",
        daysLeft: 0,
        targetScore: 85,
        ...projectInput(input),
        predictedScore: 0,
        accuracy: 0,
        questionCount: 0,
        mastered: 0,
        highRisk: 0,
        todayTotal: 0,
        todayDone: 0,
        dailyMinutes: 15,
        lastStudy: "尚未开始",
      };
      await repo.createProject(userId, data);
      return data;
    },
    async updateProject(
      userId: string,
      id: string,
      input: Record<string, unknown>,
    ) {
      const old = await repo.project(userId, id);
      if (!old) throw new InputError("项目不存在", 404);
      const patch = projectInput({ ...old, ...input });
      const data = {
        ...old,
        ...patch,
        targetScore: patch.targetScore ?? Number(old.targetScore ?? 85),
      };
      await repo.updateProject(userId, id, data);
      return data;
    },
  };
}
