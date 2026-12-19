import { expect, it, vi } from "vitest";
import {
  complete,
  screenshotSchema,
  previewQuestions,
  questionsCsv,
} from "@cramflow/shared";

it("截图转换使用兼容接口的非流式图片请求，拒绝无效编码", async () => {
  expect(
    screenshotSchema.safeParse({ type: "image/png", data: "!!!!" }).success,
  ).toBe(false);
  const image = { type: "image/png", data: "iVBORw0KGgo=" } as const;
  const request = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(
      Response.json({ choices: [{ message: { content: "[]" } }] }),
    );
  try {
    await complete(
      {
        provider: "openai-compatible",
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
    expect(body.stream).not.toBe(true);
    expect(body.messages[1].content[1]).toEqual({
      type: "image_url",
      image_url: { url: `data:${image.type};base64,${image.data}` },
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
