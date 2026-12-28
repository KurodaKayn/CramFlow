import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { sign, verify } from "hono/jwt";
import { z } from "zod";
import { timeAuth } from "../libs/database";
import type { WorkspaceRepository } from "../repositories/interfaces";

const scrypt = promisify(scryptCallback);
export type SessionUser = {
  id: string;
  email: string;
  name: string;
  guest?: boolean;
};
export const SESSION_MAX_AGE = 30 * 86400;
export const GUEST_EMAIL_SUFFIX = "@guest.cramflow.example";
function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32))
    throw new InputError("error.jwt_secret_missing");
  return secret || "cramflow-development-secret";
}
export async function issueSessionToken(user: SessionUser) {
  return sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      ...(user.guest ? { guest: true } : {}),
      exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
    },
    jwtSecret(),
    "HS256",
  );
}
export async function verifySessionToken(
  token: string,
): Promise<SessionUser | undefined> {
  try {
    const payload = await verify(token, jwtSecret(), "HS256");
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string"
    )
      return undefined;
    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      ...(payload.guest === true ? { guest: true } : {}),
    };
  } catch {
    return undefined;
  }
}
export class InputError extends Error {
  constructor(
    message: string,
    public status: 400 | 401 | 403 | 404 | 409 | 502 = 400,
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
const emailField = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toLowerCase() : ""),
  z
    .string()
    .max(254, "error.invalid_email")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "error.invalid_email"),
);
const passwordField = z.preprocess(
  (value) => (typeof value === "string" ? value : ""),
  z
    .string()
    .min(8, "error.invalid_password")
    .max(128, "error.invalid_password"),
);
const loginCredentialsSchema = z.object({
  email: emailField,
  password: passwordField,
});
const registerCredentialsSchema = loginCredentialsSchema.extend({
  name: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : ""),
    z.string().min(1, "error.invalid_name").max(80, "error.invalid_name"),
  ),
});
export function credentials(input: Record<string, unknown>, register: boolean) {
  const parsed = register
    ? registerCredentialsSchema.safeParse(input)
    : loginCredentialsSchema.safeParse(input);
  if (!parsed.success) throw new InputError(parsed.error.issues[0].message);
  return {
    email: parsed.data.email,
    password: parsed.data.password,
    name: "name" in parsed.data ? (parsed.data.name as string) : "",
  };
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

const projectInputSchema = z
  .object({
    name: z.preprocess(
      (value) => (typeof value === "string" ? value.trim() : ""),
      z
        .string()
        .min(1, "error.invalid_project_name")
        .max(100, "error.invalid_project_name"),
    ),
    description: z.preprocess(
      (value) => (typeof value === "string" ? value.trim() : ""),
      z.string().max(2000, "error.invalid_project_name"),
    ),
    examDate: z.preprocess(
      (value) => (typeof value === "string" ? value : ""),
      z
        .string()
        .refine(
          (value) => value === "" || isCalendarDate(value),
          "error.invalid_exam_date",
        ),
    ),
    targetScore: z.unknown().optional(),
    color: z.preprocess(
      (value) =>
        typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
          ? value
          : "#9a7448",
      z.string(),
    ),
    icon: z.preprocess(
      (value) =>
        typeof value === "string" && /^[a-z0-9-]{1,40}$/.test(value)
          ? value
          : "book-open",
      z.string(),
    ),
  })
  .superRefine((value, ctx) => {
    const score = value.targetScore;
    if (
      score !== undefined &&
      (typeof score !== "number" ||
        !Number.isInteger(score) ||
        score < 1 ||
        score > 100)
    )
      ctx.addIssue({
        code: "custom",
        path: ["targetScore"],
        message: "error.invalid_target_score",
      });
  })
  .transform((value) => ({
    name: value.name,
    description: value.description,
    color: value.color,
    icon: value.icon,
    examDate: value.examDate,
    ...(value.targetScore === undefined
      ? {}
      : { targetScore: value.targetScore as number }),
  }));

export function projectInput(input: Record<string, unknown>) {
  const parsed = projectInputSchema.safeParse(input);
  if (!parsed.success) throw new InputError(parsed.error.issues[0].message);
  return parsed.data;
}

// 旧项目也可能有日期和目标分，只有服务端生成的计划编号代表已加入。
function projectPlanId(project: Record<string, unknown>) {
  const { planId } = project;
  return typeof planId === "string" && planId.trim() ? planId : null;
}

const planOffsetSchema = z
  .unknown()
  .refine(
    (value): value is number =>
      typeof value === "number" &&
      Number.isInteger(value) &&
      Math.abs(value) <= 840,
    "error.plan_invalid",
  );

export function localDay(offset: unknown = 0) {
  const parsed = planOffsetSchema.safeParse(offset);
  if (!parsed.success) throw new InputError(parsed.error.issues[0].message);
  return new Date(Date.now() + parsed.data * 60_000).toISOString().slice(0, 10);
}

export function activePlanId(project: Record<string, unknown>, today: string) {
  return typeof project.examDate === "string" && project.examDate > today
    ? projectPlanId(project)
    : null;
}

const planActionSchema = z.enum(["join", "update", "leave"]).optional();

function projectUpdate(
  old: Record<string, unknown>,
  input: Record<string, unknown>,
) {
  const planId = projectPlanId(old);
  const { offset = 0 } = input;
  const parsedAction = planActionSchema.safeParse(input.planAction);
  if (!parsedAction.success) throw new InputError("error.plan_invalid");
  const planAction = parsedAction.data;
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
      if (email.endsWith(GUEST_EMAIL_SUFFIX)) {
        if (register) throw new InputError("error.invalid_email");
        throw new InputError("error.guest_device_only", 403);
      }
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
      const sessionUser = {
        id: user!.id as string,
        email,
        name: user!.name as string,
      };
      return {
        token: await issueSessionToken(sessionUser),
        user: sessionUser,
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
