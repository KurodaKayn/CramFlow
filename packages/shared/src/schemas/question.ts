import { z } from "zod";

/** Canonical question type identifiers used everywhere (DB, API, import/export). */
export const questionTypes = [
  "single",
  "multiple",
  "truefalse",
  "blank",
  "essay",
] as const;
export type QuestionType = (typeof questionTypes)[number];

/** Canonical difficulty levels. */
export const difficulties = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof difficulties)[number];

/**
 * Human-readable labels for display. These are i18n keys — the UI layer
 * (react-i18next) resolves them per locale. Kept here so both front and
 * back end agree on the canonical type values and the label key namespace.
 */
export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single: "question.type.single",
  multiple: "question.type.multiple",
  truefalse: "question.type.truefalse",
  blank: "question.type.blank",
  essay: "question.type.essay",
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "question.difficulty.easy",
  medium: "question.difficulty.medium",
  hard: "question.difficulty.hard",
};

export const questionSchema = z
  .object({
    type: z.enum(questionTypes),
    stem: z.string().trim().min(1).max(20000),
    options: z.array(z.string().trim().min(1).max(10000)).max(26).default([]),
    answer: z.array(z.string().trim().min(1).max(20000)).min(1).max(100),
    explanation: z.string().max(50000).default(""),
    tags: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
    difficulty: z.enum(difficulties).default("medium"),
  })
  .superRefine((q, ctx) => {
    const issue = (code: string, message: string) =>
      ctx.addIssue({ code: "custom", params: { i18n: code }, message });
    switch (q.type) {
      case "single":
      case "multiple": {
        if (q.options.length < 2)
          issue(
            "validation.choice.need_options",
            "choice questions need at least two options",
          );
        if (q.type === "single" && q.answer.length !== 1)
          issue(
            "validation.single.one_answer",
            "single choice accepts exactly one answer",
          );
        if (q.type === "multiple" && q.answer.length < 2)
          issue(
            "validation.multiple.at_least_two",
            "multiple choice needs at least two answers",
          );
        if (
          q.answer.some(
            (a) =>
              !/^[A-Z]$/.test(a) || a.charCodeAt(0) - 65 >= q.options.length,
          )
        )
          issue(
            "validation.choice.invalid_letter",
            "answer must be a valid option letter",
          );
        if (new Set(q.answer).size !== q.answer.length)
          issue("validation.choice.duplicate", "answers must not repeat");
        break;
      }
      case "truefalse": {
        if (q.answer.length !== 1 || !["T", "F"].includes(q.answer[0]))
          issue(
            "validation.truefalse.T_or_F",
            "true/false answer must be T or F",
          );
        if (
          q.options.length &&
          JSON.stringify(q.options) !== JSON.stringify(["T", "F"])
        )
          issue(
            "validation.truefalse.options",
            "true/false options must be T and F",
          );
        break;
      }
      case "blank": {
        if (q.options.length)
          issue(
            "validation.no_options",
            "blank and essay questions take no options",
          );
        break;
      }
      case "essay": {
        if (q.options.length)
          issue(
            "validation.no_options",
            "blank and essay questions take no options",
          );
        if (q.answer.length !== 1)
          issue(
            "validation.essay.one_answer",
            "essay questions take a single reference answer",
          );
        break;
      }
    }
  });

export type QuestionInput = z.infer<typeof questionSchema>;

export function resolveOptionPlaceholders(text: string) {
  return text.replace(/\{\{\s*([A-Za-z])\s*\}\}/g, (_match, letter: string) =>
    letter.toUpperCase(),
  );
}

/**
 * Remap `{{A}}`-style option placeholders after options are shuffled.
 * `order` maps each new option position to its original index.
 */
export function remapOptionPlaceholders(text: string, order: number[]) {
  const mapping = new Map<string, string>();
  order.forEach((originalIndex, newIndex) => {
    mapping.set(
      String.fromCharCode(65 + originalIndex),
      String.fromCharCode(65 + newIndex),
    );
  });
  return text.replace(/\{\{\s*([A-Za-z])\s*\}\}/g, (_match, letter: string) => {
    const original = letter.toUpperCase();
    return `{{${mapping.get(original) ?? original}}}`;
  });
}

export function questionIdentity(q: QuestionInput) {
  return JSON.stringify([
    q.type,
    q.stem,
    q.options,
    q.type === "multiple" ? [...q.answer].sort() : q.answer,
  ]);
}
