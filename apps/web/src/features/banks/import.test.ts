import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseHTML } from "linkedom";
import { ImportSources } from "./ImportSources";
import { extractDocumentText } from "./import-document";
import {
  complete,
  conversionJsonSchema,
  conversionPrompt,
  convertQuestions,
  remapOptionPlaceholders,
  resolveOptionPlaceholders,
  screenshotSchema,
  previewQuestions,
  questionsCsv,
  stripOptionLabels,
  stripQuestionNumber,
} from "@cramflow/shared";

it("静态导入页直接展示校验区，不显示二级 tab、模板下载与模型选择", () => {
  const html = renderToStaticMarkup(
    createElement(ImportSources, {
      bankId: "test",
      mode: "static",
      onPreview: vi.fn(),
    }),
  );
  const { document } = parseHTML(html);
  expect(document.querySelectorAll('[data-slot="tabs-trigger"]')).toHaveLength(
    0,
  );
  expect(
    document.querySelector("input[type=file]")?.getAttribute("accept"),
  ).toBe(".json,.csv");
  const scriptLink = document.querySelector('a[download="chaoxing.user.js"]');
  expect(scriptLink?.getAttribute("href")).toBe("/chaoxing.user.js");
  const logoSrc = scriptLink?.querySelector("img")?.getAttribute("src") ?? "";
  expect(logoSrc.startsWith("data:image/svg+xml")).toBe(true);
  expect(decodeURIComponent(logoSrc)).toContain("#ED1B23");
  expect(document.querySelector('a[download="cramflow.json"]')).toBeNull();
  expect(html).toContain("Choose JSON / CSV");
  expect(html).not.toContain("Upload document or screenshot");
  const exportButton = Array.from(document.querySelectorAll("button")).find(
    (button) => button.textContent?.includes("Export"),
  );
  expect(exportButton).toBeTruthy();
  expect(exportButton?.hasAttribute("disabled")).toBe(true);
});

it("AI 智能识别页只展示 AI 识别区，不再有二级 tab", () => {
  const html = renderToStaticMarkup(
    createElement(ImportSources, {
      bankId: "test",
      mode: "ai",
      onPreview: vi.fn(),
    }),
  );
  const { document } = parseHTML(html);
  expect(document.querySelectorAll('[data-slot="tabs-trigger"]')).toHaveLength(
    0,
  );
  expect(
    document.querySelector("input[type=file]")?.getAttribute("accept"),
  ).toContain(".docx,.pdf");
  expect(document.querySelector('a[download="chaoxing.user.js"]')).toBeNull();
  expect(html).toContain("Upload document or screenshot");
  expect(html).not.toContain("Choose JSON / CSV");
});

it("AI 导入保留自由文本并拒绝不支持的文件", async () => {
  const text = "问题：HTTP 默认端口？\n答：80";
  for (const extension of ["TXT", "md", "json", "csv"]) {
    const file = new File([text], `sample.${extension}`);
    expect(await extractDocumentText(file)).toBe(text);
  }
  await expect(
    extractDocumentText(new File([text], "sample.xls")),
  ).rejects.toThrow("import.unsupported_file");
});

it("AI 导入将 Word 提取结果交给用户编辑，文件损坏时不返回原始字节", async () => {
  const extractRawText = vi
    .fn()
    .mockResolvedValueOnce({ value: "  sample question\n" })
    .mockRejectedValueOnce(new Error());
  vi.doMock("mammoth", () => ({ default: { extractRawText } }));
  try {
    const file = new File(["docx"], "sample.DOCX");
    expect(await extractDocumentText(file)).toBe("sample question");
    expect(extractRawText).toHaveBeenCalledWith({
      arrayBuffer: await file.arrayBuffer(),
    });
    await expect(extractDocumentText(file)).rejects.toThrow(
      "import.document_read_error",
    );
  } finally {
    vi.doUnmock("mammoth");
  }
});

it("AI 导入逐页提取 PDF 文字，保留换行并释放文档", async () => {
  const destroy = vi.fn();
  const getPage = async (page: number) => ({
    getTextContent: async () => ({
      items: [{ str: `问题 ${page}`, hasEOL: true }, { str: "答案" }],
    }),
    cleanup: vi.fn(),
  });
  vi.doMock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
    GlobalWorkerOptions: {},
    getDocument: () => ({
      promise: Promise.resolve({ numPages: 2, getPage }),
      destroy,
    }),
  }));
  try {
    expect(await extractDocumentText(new File(["pdf"], "sample.pdf"))).toBe(
      "问题 1\n答案\n\n问题 2\n答案",
    );
    expect(destroy).toHaveBeenCalledOnce();
  } finally {
    vi.doUnmock("pdfjs-dist/legacy/build/pdf.mjs");
  }
});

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

it("清理题号和选项字母前缀，不误删正常内容", () => {
  expect(stripQuestionNumber("17.  三层二叉树最多有几个结点?")).toBe(
    "三层二叉树最多有几个结点?",
  );
  expect(stripQuestionNumber("3.14 是圆周率")).toBe("3.14 是圆周率");
  expect(stripOptionLabels(["A. 3个", "B. 4个", "C. 7个", "D. 8个"])).toEqual([
    "3个",
    "4个",
    "7个",
    "8个",
  ]);
  expect(stripOptionLabels(["A型血", "B型血", "C型血", "D型血"])).toEqual([
    "A型血",
    "B型血",
    "C型血",
    "D型血",
  ]);
  expect(stripOptionLabels(["B树", "B+树"])).toEqual(["B树", "B+树"]);
});

it("静态导入拒绝非模板内容，保留题型约束与旧版导出兼容性", () => {
  expect(() => previewQuestions("任意试题", "json")).toThrow(
    "import.json_parse_error",
  );
  expect(() => previewQuestions("{}", "json")).toThrow("import.json_not_array");
  expect(() =>
    previewQuestions("type,stem,answers\nblank,问题,A", "csv"),
  ).toThrow("import.csv_parse_error");
  const row = { type: "blank", stem: "问题", answer: ["A"] };
  const rows = previewQuestions(
    JSON.stringify([
      { ...row, custom: true },
      { ...row, type: "single" },
      { ...row, id: "q", bankId: "b", mastery: 10 },
      row,
    ]),
    "json",
  );
  expect(rows[0].question).toBeUndefined();
  expect(rows[1].errors).toContain("validation.choice.need_options");
  expect(rows[2].question).toMatchObject(row);
  expect(rows[2].question).not.toHaveProperty("mastery");
  expect(rows[3].duplicate).toBe(true);
});

it("导入校验错误返回可本地化的 i18n key", () => {
  const preview = previewQuestions(
    JSON.stringify([
      { type: "single", stem: "", options: ["甲", "乙"], answer: ["A"] },
    ]),
    "json",
  );
  expect(preview[0]?.errors).toContain("validation.stem_required");
  const custom = previewQuestions(
    JSON.stringify([
      {
        type: "single",
        stem: "题干",
        options: ["甲", "乙"],
        answer: ["A", "B"],
      },
    ]),
    "json",
  );
  expect(custom[0]?.errors).toEqual(["validation.single.one_answer"]);
});

it("解析使用选项占位符并在乱序时重映射", () => {
  expect(conversionPrompt).toContain("{{A}}");
  const order = [0, 2, 1, 3];
  expect(resolveOptionPlaceholders("因此选 {{B}}。")).toBe("因此选 B。");
  expect(remapOptionPlaceholders("因此选 {{B}}。", order)).toBe(
    "因此选 {{C}}。",
  );
  expect(
    resolveOptionPlaceholders(remapOptionPlaceholders("因此选 {{B}}。", order)),
  ).toBe("因此选 C。");
  expect(remapOptionPlaceholders("设 A 为根结点", order)).toBe("设 A 为根结点");
});

it("AI 转换优先使用严格 JSON Schema，并在不支持时降级", async () => {
  const config = {
    provider: "openai-compatible",
    apiKey: "mock",
    model: "mock",
    baseUrl: "https://mock",
  };
  const content = JSON.stringify({
    questions: [
      {
        type: "single",
        stem: "17.  三层二叉树最多有几个结点?",
        options: ["A. 3个", "B. 4个", "C. 7个", "D. 8个"],
        answer: ["C"],
        explanation: "7个",
        tags: ["二叉树"],
        difficulty: "easy",
      },
    ],
  });
  const request = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(() =>
      Promise.resolve(Response.json({ choices: [{ message: { content } }] })),
    );
  try {
    const result = await convertQuestions(config, "题目");
    expect(result.questions[0]?.stem).toBe("三层二叉树最多有几个结点?");
    expect(result.questions[0]?.options).toEqual(["3个", "4个", "7个", "8个"]);
    const body = JSON.parse(String(request.mock.calls[0][1]?.body));
    expect(body.response_format).toEqual({
      type: "json_schema",
      json_schema: {
        name: "question_import",
        strict: true,
        schema: conversionJsonSchema,
      },
    });

    request.mockResolvedValueOnce(
      Response.json(
        { error: { message: "response_format is not supported" } },
        { status: 400 },
      ),
    );
    await convertQuestions(config, "题目");
    expect(request).toHaveBeenCalledTimes(3);
    expect(
      JSON.parse(String(request.mock.calls[2][1]?.body)).response_format,
    ).toEqual({ type: "json_object" });
  } finally {
    request.mockRestore();
  }
});

it("校验失败时自动纠错一次，仍失败则保留合法题目", async () => {
  const config = {
    provider: "openai-compatible",
    apiKey: "mock",
    model: "mock",
    baseUrl: "https://mock",
  };
  const broken = {
    questions: [
      {
        type: "single",
        stem: "合法题目",
        options: ["a", "b"],
        answer: ["A"],
        explanation: "",
        tags: [],
        difficulty: "easy",
      },
      {
        type: "single",
        stem: "答案数量错误",
        options: ["a", "b"],
        answer: ["A", "B"],
        explanation: "",
        tags: [],
        difficulty: "easy",
      },
    ],
  };
  const repaired = {
    questions: [
      {
        type: "single",
        stem: "答案数量错误",
        options: ["a", "b"],
        answer: ["B"],
        explanation: "",
        tags: [],
        difficulty: "easy",
      },
    ],
  };
  const request = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      Response.json({
        choices: [{ message: { content: JSON.stringify(broken) } }],
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        choices: [{ message: { content: JSON.stringify(repaired) } }],
      }),
    );
  try {
    const result = await convertQuestions(config, "题目");
    expect(request).toHaveBeenCalledTimes(2);
    expect(result.errors).toEqual([]);
    expect(result.questions.map((question) => question.stem)).toEqual([
      "合法题目",
      "答案数量错误",
    ]);
    expect(result.questions[1]?.answer).toEqual(["B"]);
  } finally {
    request.mockRestore();
  }

  const stillBroken = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      Response.json({
        choices: [{ message: { content: JSON.stringify(broken) } }],
      }),
    ),
  );
  try {
    const result = await convertQuestions(config, "题目");
    expect(stillBroken).toHaveBeenCalledTimes(2);
    expect(result.questions.map((question) => question.stem)).toEqual([
      "合法题目",
    ]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.row).toBe(2);
  } finally {
    stillBroken.mockRestore();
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
