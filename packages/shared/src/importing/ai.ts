import {
  completeJson,
  conversionPrompt,
  screenshotPrompt,
  type ChatModelConfig,
  type Screenshot,
} from "../ai";
import { questionSchema, type QuestionInput } from "../schemas/question";
import { localisedErrorKeys, localisedErrorMessage } from "./questions";

export interface QuestionImportIssue {
  row: number;
  errors: string[];
}

export interface QuestionImportResult {
  questions: QuestionInput[];
  errors: QuestionImportIssue[];
}

const leadingQuestionNumber =
  /^\s*(?:第\s*\d+\s*题\s*[.．、:：]?\s*|[（(]\s*\d+\s*[)）]\s*|[Qq]?\s*\d+\s*[.．、:：)）]\s*(?!\d))/;

export function stripQuestionNumber(stem: string) {
  return stem.replace(leadingQuestionNumber, "").trim();
}

function optionLabelPattern(letter: string) {
  return new RegExp(
    `^\\s*(?:[（(]\\s*${letter}\\s*[)）]|${letter}\\s*[.．、:：)）]|${letter}\\s+)\\s*`,
    "i",
  );
}

export function stripOptionLabels(options: string[]) {
  if (options.length < 2) return options;
  const patterns = options.map((_, index) =>
    optionLabelPattern(String.fromCharCode(65 + index)),
  );
  const matches = options.map((option, index) => patterns[index].test(option));
  if (matches.filter(Boolean).length < Math.min(2, options.length))
    return options;
  return options.map((option, index) => {
    if (!matches[index]) return option;
    const stripped = option.replace(patterns[index], "").trim();
    return stripped || option;
  });
}

function sanitizeRecord(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const record = { ...(raw as Record<string, unknown>) };
  if (typeof record.stem === "string")
    record.stem = stripQuestionNumber(record.stem);
  if (
    Array.isArray(record.options) &&
    record.options.every(
      (option): option is string => typeof option === "string",
    )
  )
    record.options = stripOptionLabels(record.options);
  return record;
}

function parseJson(content: string): unknown {
  const trimmed = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.search(/[[{]/);
    const end = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        // fall through to the localized error below
      }
    }
    throw new Error("error.ai_not_json");
  }
}

function extractRecords(parsed: unknown) {
  let list: unknown[] | null = null;
  if (Array.isArray(parsed)) list = parsed;
  else if (parsed && typeof parsed === "object") {
    const questions = (parsed as { questions?: unknown }).questions;
    if (Array.isArray(questions)) list = questions;
  }
  if (!list || list.length < 1 || list.length > 500)
    throw new Error("error.ai_invalid_count");
  return list;
}

type Slot =
  | { question: QuestionInput }
  | { raw: unknown; errors: string[]; messages: string[] };

function validateRecord(raw: unknown): Slot {
  const sanitized = sanitizeRecord(raw);
  const result = questionSchema.safeParse(sanitized);
  if (!result.success)
    return {
      raw: sanitized,
      errors: localisedErrorKeys(result.error.issues),
      messages: localisedErrorMessage(result.error.issues),
    };
  return { question: result.data };
}

async function requestQuestions(
  config: ChatModelConfig,
  content: string,
  image?: Screenshot,
) {
  try {
    return await completeJson(
      config,
      [{ role: "user", content }],
      conversionPrompt,
      image,
    );
  } catch {
    throw new Error("error.ai_call_failed");
  }
}

export async function convertQuestions(
  config: ChatModelConfig,
  text: string,
  image?: Screenshot,
): Promise<QuestionImportResult> {
  const content = await requestQuestions(
    config,
    image ? screenshotPrompt : text,
    image,
  );
  const records = extractRecords(parseJson(content));
  const slots = records.map(validateRecord);
  const invalid = slots
    .map((slot, index) => ("errors" in slot ? index : -1))
    .filter((index) => index >= 0);

  if (invalid.length) {
    const failed = invalid.map((index) => {
      const slot = slots[index];
      return {
        row: index + 1,
        question: "raw" in slot ? slot.raw : undefined,
        errors: "messages" in slot ? slot.messages : [],
      };
    });
    try {
      const repaired = await requestQuestions(
        config,
        [
          "The following questions failed validation. Fix them and return a JSON object with a questions array containing only the corrected questions, in the same order as the list below.",
          JSON.stringify(failed, null, 2),
        ].join("\n"),
        image,
      );
      const repairedSlots = extractRecords(parseJson(repaired)).map(
        validateRecord,
      );
      if (repairedSlots.length === records.length) {
        for (const index of invalid) {
          const candidate = repairedSlots[index];
          if (candidate && "question" in candidate) slots[index] = candidate;
        }
      } else {
        invalid.forEach((index, position) => {
          const candidate = repairedSlots[position];
          if (candidate && "question" in candidate) slots[index] = candidate;
        });
      }
    } catch {
      // 自动纠错只尝试一次，失败时保留其余合法题目
    }
  }

  const questions: QuestionInput[] = [];
  const errors: QuestionImportIssue[] = [];
  slots.forEach((slot, index) => {
    if ("question" in slot) questions.push(slot.question);
    else errors.push({ row: index + 1, errors: slot.errors });
  });
  if (!questions.length) throw new Error("error.ai_invalid_format");
  return { questions, errors };
}
