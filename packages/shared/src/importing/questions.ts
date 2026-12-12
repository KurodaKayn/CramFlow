import Papa from "papaparse";
import { questionIdentity, questionSchema, type QuestionInput } from "../schemas/question";

export interface ImportPreview {
  row: number;
  question?: QuestionInput;
  errors: string[];
  duplicate: boolean;
}
export function previewQuestions(text: string, format: "json" | "csv", existing: QuestionInput[] = []): ImportPreview[] {
  let records: unknown[];
  if (text.length > 5_000_000) throw new Error("导入文件不能超过 5 MB");
  if (format === "json") {
    const parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
    if (!Array.isArray(parsed)) throw new Error("JSON 顶层必须为题目数组");
    records = parsed;
  } else {
    const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: "greedy" });
    if (parsed.errors.length) throw new Error(`CSV 格式错误：${parsed.errors[0].message}`);
    records = parsed.data.map((row) => {
      const result: Record<string, unknown> = { ...row };
      for (const key of ["options", "answer", "tags"]) {
        const value = row[key];
        if (!value) { result[key] = []; continue; }
        try { result[key] = JSON.parse(value); } catch { result[key] = value.split("|").map((part) => part.trim()); }
      }
      if (!result.difficulty) delete result.difficulty;
      return result;
    });
  }
  if (!records.length || records.length > 5000) throw new Error("每次导入 1–5000 道题");
  const identities = new Set(existing.map(questionIdentity));
  return records.map((record, index) => {
    const result = questionSchema.safeParse(record);
    if (!result.success) return { row: index + 1, errors: result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`), duplicate: false };
    const identity = questionIdentity(result.data);
    const duplicate = identities.has(identity);
    identities.add(identity);
    return { row: index + 1, question: result.data, errors: [], duplicate };
  });
}
