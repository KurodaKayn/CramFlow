import { expect, it, vi } from "vitest";
import {
  complete,
  screenshotSchema,
  previewQuestions,
  questionsCsv,
} from "@cramflow/shared";

it("Anthropic 使用 base64 图片块，拒绝无效编码", async () => {
  expect(
    screenshotSchema.safeParse({ type: "image/png", data: "!!!!" }).success,
  ).toBe(false);
  const image = { type: "image/png", data: "iVBORw0KGgo=" } as const;
  const request = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json({ content: [{ text: "[]" }] }));
  try {
    await complete(
      {
        provider: "anthropic",
        apiKey: "mock",
        model: "mock",
        baseUrl: "https://mock",
      },
      [{ role: "user", content: "识别" }],
      undefined,
      true,
      image,
    );
    const body = JSON.parse(String(request.mock.calls[0][1]?.body));
    expect(body.messages[0].content[1]).toEqual({
      type: "image",
      source: { type: "base64", media_type: image.type, data: image.data },
    });
  } finally {
    request.mockRestore();
  }
});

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
