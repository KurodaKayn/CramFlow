import Papa from "papaparse";
import {
  questionIdentity,
  questionSchema,
  type QuestionInput,
} from "../schemas/question";

export interface ImportPreview {
  row: number;
  question?: QuestionInput;
  errors: string[];
  duplicate: boolean;
}

type QuestionIssue = {
  path: unknown[];
  message: string;
  params?: unknown;
};

export function questionIssueKey(issue: QuestionIssue) {
  const params = issue.params as { i18n?: string } | undefined;
  if (params?.i18n) return params.i18n;
  const field = typeof issue.path[0] === "string" ? issue.path[0] : "";
  if (field === "stem") return "validation.stem_required";
  if (field === "answer") return "validation.answer_required";
  if (field === "type") return "validation.type_invalid";
  if (field === "difficulty") return "validation.difficulty_invalid";
  if (field === "options") return "validation.options_invalid";
  if (field === "explanation") return "validation.explanation_invalid";
  if (field === "tags") return "validation.tags_invalid";
  return "validation.invalid";
}

/** i18n keys for UI display. */
export function localisedErrorKeys(issues: QuestionIssue[]) {
  return issues.map(questionIssueKey);
}

/** Human-readable messages for AI repair prompts. */
export function localisedErrorMessage(issues: QuestionIssue[]) {
  return issues.map((i) => `${i.path.join(".")} ${i.message}`);
}

export function questionsCsv(items: QuestionInput[]) {
  return (
    "\uFEFF" +
    Papa.unparse(
      items.map(
        ({ type, stem, options, answer, explanation, tags, difficulty }) => ({
          type,
          stem,
          options: JSON.stringify(options),
          answer: JSON.stringify(answer),
          explanation,
          tags: JSON.stringify(tags),
          difficulty,
        }),
      ),
      { escapeFormulae: true },
    )
  );
}

const importSchema = questionSchema.strict();
// 旧版题库 JSON 导出包含学习进度，允许读取但不导入这些字段。
const progressFields = [
  "id",
  "bankId",
  "mastery",
  "status",
  "inMistakes",
  "wrongCount",
  "correctStreak",
];

export function previewQuestions(
  text: string,
  format: "json" | "csv",
  existing: QuestionInput[] = [],
): ImportPreview[] {
  let records: unknown[];
  if (text.length > 5_000_000) throw new Error("import.too_large");
  if (format === "json") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch {
      throw new Error("import.json_parse_error");
    }
    if (!Array.isArray(parsed)) throw new Error("import.json_not_array");
    for (const row of parsed) {
      if (row && typeof row === "object" && "bankId" in row && "id" in row) {
        for (const key of progressFields) delete row[key];
      }
    }
    records = parsed;
  } else {
    const parsed = Papa.parse<Record<string, string>>(
      text.replace(/^\uFEFF/, ""),
      {
        header: true,
        delimiter: ",",
        skipEmptyLines: "greedy",
      },
    );
    const fields = parsed.meta.fields ?? [];
    if (
      parsed.errors.length ||
      fields.some((key) => !Object.hasOwn(questionSchema.shape, key)) ||
      !["type", "stem", "answer"].every((key) => fields.includes(key))
    ) {
      throw new Error("import.csv_parse_error");
    }
    records = parsed.data.map((row) => {
      const result: Record<string, unknown> = { ...row };
      for (const key of ["options", "answer", "tags"]) {
        const value = row[key];
        if (!value) {
          result[key] = [];
          continue;
        }
        try {
          result[key] = JSON.parse(value);
        } catch {
          result[key] = value.split("|").map((part) => part.trim());
        }
      }
      if (!result.difficulty) delete result.difficulty;
      return result;
    });
  }
  if (!records.length || records.length > 5000)
    throw new Error("import.batch_limit");
  const identities = new Set(existing.map(questionIdentity));
  return records.map((record, index) => {
    const result = importSchema.safeParse(record);
    if (!result.success) {
      return {
        row: index + 1,
        errors: localisedErrorKeys(result.error.issues),
        duplicate: false,
      };
    }
    const identity = questionIdentity(result.data);
    const duplicate = identities.has(identity);
    identities.add(identity);
    return { row: index + 1, question: result.data, errors: [], duplicate };
  });
}
