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

export function localisedErrorMessage(
  issues: { path: unknown[]; message: string }[],
) {
  // We always return the English-friendly message for API consistency;
  // UI layer can re-i18n using the i18n key in params when available.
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

export function previewQuestions(
  text: string,
  format: "json" | "csv",
  existing: QuestionInput[] = [],
): ImportPreview[] {
  let records: unknown[];
  if (text.length > 5_000_000) throw new Error("import.too_large");
  if (format === "json") {
    const parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
    if (!Array.isArray(parsed)) throw new Error("import.json_not_array");
    records = parsed;
  } else {
    const parsed = Papa.parse<Record<string, string>>(
      text.replace(/^\uFEFF/, ""),
      {
        header: true,
        skipEmptyLines: "greedy",
      },
    );
    if (parsed.errors.length) throw new Error("import.csv_parse_error");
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
    const result = questionSchema.safeParse(record);
    if (!result.success) {
      return {
        row: index + 1,
        errors: localisedErrorMessage(result.error.issues),
        duplicate: false,
      };
    }
    const identity = questionIdentity(result.data);
    const duplicate = identities.has(identity);
    identities.add(identity);
    return { row: index + 1, question: result.data, errors: [], duplicate };
  });
}
