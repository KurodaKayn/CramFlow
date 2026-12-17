import { z } from "zod";
import { difficulties, questionTypes } from "@cramflow/shared";

export function zodErrorKey(error: z.ZodError) {
  const issue = error.issues[0];
  const params =
    issue && "params" in issue
      ? (issue.params as { i18n?: string } | undefined)
      : undefined;
  return params?.i18n ?? issue?.message ?? "";
}

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  });

export function authSchema(mode: "login" | "register") {
  const base = z.object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "auth.errorEmail")
      .max(254, "auth.errorEmail")
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "auth.errorEmail"),
    password: z
      .string()
      .min(8, "auth.errorPassword")
      .max(128, "auth.errorPassword"),
    name:
      mode === "register"
        ? z.string().trim().min(1, "auth.errorName").max(80, "auth.errorName")
        : z.string(),
    confirm: z.string(),
  });
  if (mode === "login") return base;
  return base.superRefine((value, ctx) => {
    if (value.password !== value.confirm)
      ctx.addIssue({
        code: "custom",
        path: ["confirm"],
        message: "auth.errorConfirm",
      });
  });
}

export const bankFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "error.invalid_project_name")
    .max(100, "error.invalid_project_name"),
  description: z.string().trim().max(2000, "error.invalid_project_name"),
  examDate: z.union([z.literal(""), calendarDate]),
  targetScore: z
    .number()
    .int("error.invalid_target_score")
    .min(1, "error.invalid_target_score")
    .max(100, "error.invalid_target_score"),
  icon: z.string().regex(/^[a-z0-9-]{1,40}$/, "error.invalid_project_name"),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "error.invalid_project_name"),
});

export function planGoalSchema(today: string) {
  return z.object({
    examDate: calendarDate.refine(
      (value) => value > today,
      "study.plan.invalid",
    ),
    targetScore: z.coerce
      .number()
      .int("study.plan.invalid")
      .min(1, "study.plan.invalid")
      .max(100, "study.plan.invalid"),
  });
}

export const questionFormSchema = z
  .object({
    stem: z
      .string()
      .trim()
      .min(1, "validation.stem_required")
      .max(20000, "validation.stem_required"),
    type: z.enum(questionTypes),
    options: z.string(),
    answer: z.string().trim().min(1, "validation.answer_required"),
    explanation: z.string(),
    tags: z.string(),
    difficulty: z.enum(difficulties),
  })
  .transform((form) => {
    const isText = form.type === "blank" || form.type === "essay";
    const answer = (
      form.type === "essay" ? [form.answer] : form.answer.split(/\n/)
    )
      .map((item) => (isText ? item.trim() : item.trim().toUpperCase()))
      .filter(Boolean);
    let options: string[] = [];
    if (!isText)
      options =
        form.type === "truefalse"
          ? ["T", "F"]
          : form.options.split("\n").filter((item) => item.trim());
    return {
      stem: form.stem,
      type: form.type,
      options,
      answer,
      explanation: form.explanation,
      tags: form.tags
        .split(/[，,]/)
        .map((item) => item.trim())
        .filter(Boolean),
      difficulty: form.difficulty,
    };
  });

export const modelRequiredSchema = z.object({
  model: z.string().trim().min(1),
  key: z.string().trim().min(1),
});

export const modelConfigSchema = z
  .object({
    provider: z
      .enum(["openai", "anthropic", "custom"])
      .transform((provider) =>
        provider === "anthropic" || provider === "custom" ? provider : "openai",
      ),
    model: z.string().trim().min(1, "error.ai_fields_required"),
    key: z.string().trim().min(1, "error.ai_fields_required"),
    baseUrl: z
      .string()
      .trim()
      .min(1, "error.ai_fields_required")
      .transform((value) => value.replace(/\/$/, "")),
    storage: z.enum(["local", "remote"]),
  })
  .superRefine((value, ctx) => {
    if (
      !URL.canParse(value.baseUrl) ||
      new URL(value.baseUrl).protocol !== "https:"
    )
      ctx.addIssue({
        code: "custom",
        path: ["baseUrl"],
        message: "error.ai_https_required",
      });
  });
