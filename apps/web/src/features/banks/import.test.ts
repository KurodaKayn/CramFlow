import { expect, it } from "vitest";
import { previewQuestions, questionsCsv } from "@cramflow/shared";

it("CSV 带 BOM 并保留多行文本、分隔符和数组", () => {
  const question = {
    type: "single",
    stem: "题干,\n第二行",
    options: ["a|b", '"c"'],
    answer: ["A"],
    explanation: "说明",
    tags: ["一", "二"],
    difficulty: "easy",
  } as const;
  const csv = questionsCsv([
    {
      ...question,
      options: [...question.options],
      answer: [...question.answer],
      tags: [...question.tags],
    },
  ]);
  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(previewQuestions(csv, "csv")[0]?.question).toEqual(question);
});
