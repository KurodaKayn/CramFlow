import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { timeAuth } from "../libs/database";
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
    throw new InputError("error.invalid_email");
  if (password.length < 8 || password.length > 128)
    throw new InputError("error.invalid_password");
  if (register && (!name || name.length > 80))
    throw new InputError("error.invalid_name");
  return { email, password, name };
}
export function projectInput(input: Record<string, unknown>) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  const examDate = typeof input.examDate === "string" ? input.examDate : "";
  const targetScore = input.targetScore;
  if (!name || name.length > 100 || description.length > 2000)
    throw new InputError("error.invalid_project_name");
  if (examDate) {
    const date = new Date(`${examDate}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(examDate) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== examDate
    )
      throw new InputError("error.invalid_exam_date");
  }
  if (
    targetScore !== undefined &&
    (typeof targetScore !== "number" ||
      !Number.isInteger(targetScore) ||
      targetScore < 1 ||
      targetScore > 100)
  )
    throw new InputError("error.invalid_target_score");
  const color =
    typeof input.color === "string" && /^#[0-9a-f]{6}$/i.test(input.color)
      ? input.color
      : "#9a7448";
  const icon =
    typeof input.icon === "string" && /^[a-z0-9-]{1,40}$/.test(input.icon)
      ? input.icon
      : "book-open";
  return {
    name,
    description,
    color,
    icon,
    examDate,
    ...(targetScore === undefined ? {} : { targetScore }),
  };
}

// 旧项目也可能有日期和目标分，只有服务端生成的计划编号代表已加入。
function projectPlanId(project: Record<string, unknown>) {
  const { planId } = project;
  return typeof planId === "string" && planId.trim() ? planId : null;
}

export function localDay(offset: unknown = 0) {
  if (
    typeof offset !== "number" ||
    !Number.isInteger(offset) ||
    Math.abs(offset) > 840
  )
    throw new InputError("error.plan_invalid");
  return new Date(Date.now() + offset * 60_000).toISOString().slice(0, 10);
}

export function activePlanId(project: Record<string, unknown>, today: string) {
  return typeof project.examDate === "string" && project.examDate > today
    ? projectPlanId(project)
    : null;
}

function projectUpdate(
  old: Record<string, unknown>,
  input: Record<string, unknown>,
) {
  const planId = projectPlanId(old);
  const { planAction, offset = 0 } = input;
  const fields = { ...old, ...input };
  if (planAction === undefined || planAction === "leave") {
    const leaving = planAction === "leave";
    const patch = projectInput({
      ...fields,
      examDate: leaving ? "" : old.examDate,
      targetScore: old.targetScore ?? 85,
    });
    return { ...patch, planId: leaving ? null : planId };
  }
  if (planAction !== "join" && planAction !== "update")
    throw new InputError("error.plan_invalid");
  const today = localDay(offset);
  const activeId = activePlanId(old, today);
  if (planAction === "join" ? activeId !== null : activeId === null)
    throw new InputError("error.plan_invalid", 409);
  // 目标必须由本次请求给出，不能从旧项目或默认值补齐。
  const patch = projectInput({
    ...fields,
    examDate: input.examDate,
    targetScore: input.targetScore,
  });
  if (patch.examDate <= today) throw new InputError("error.invalid_exam_date");
  if (patch.targetScore === undefined)
    throw new InputError("error.invalid_target_score");
  return { ...patch, planId: activeId ?? randomUUID() };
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
        if (user) throw new InputError("error.email_registered", 409);
        const id = randomUUID();
        try {
          await repo.createUser(id, email, name, await hashPassword(password));
        } catch (error) {
          if ((error as { code?: string }).code === "ER_DUP_ENTRY")
            throw new InputError("error.email_registered", 409);
          throw error;
        }
        user = { id, email, name };
      } else if (
        !user ||
        !(await timeAuth("verifyPassword", () =>
          verifyPassword(password, user!.password_hash!),
        ))
      ) {
        throw new InputError("error.invalid_credentials", 401);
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
        planId: null,
        ...projectInput(input),
        predictedScore: 0,
        accuracy: 0,
        questionCount: 0,
        mastered: 0,
        highRisk: 0,
        todayTotal: 0,
        todayDone: 0,
        dailyMinutes: 15,
        lastStudy: "",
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
      if (!old) throw new InputError("error.project_not_found", 404);
      const data = { ...old, ...projectUpdate(old, input) };
      await repo.updateProject(userId, id, data);
      return data;
    },
  };
}
