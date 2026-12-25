import { test } from "node:test";
import assert from "node:assert/strict";
import { aiService } from "./ai";

test("AI 配置不回显密钥并将模型 JSON 解析为题目", async () => {
  const saved: { apiKey: string }[] = [];
  const repo = {
    modelConfigs: async () => [
      {
        id: "config-1",
        provider: "openai-compatible",
        model: "mock",
        baseUrl: "https://mock",
      },
    ],
    saveModelConfig: async (_userId: string, config: { apiKey: string }) => {
      saved.push(config);
    },
    deleteModelConfig: async () => {},
    modelConfig: async () => ({
      provider: "openai-compatible",
      model: "mock",
      baseUrl: "https://mock",
      apiKey: saved[0].apiKey,
    }),
  } as never;
  const service = aiService(repo);
  const config = await service.saveConfig("user-1", {
    provider: "openai-compatible",
    model: "mock",
    baseUrl: "https://mock/",
    apiKey: "secret-key",
  });
  assert.equal(config.baseUrl, "https://mock");
  assert.notEqual(saved[0].apiKey, "secret-key");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify([
                {
                  type: "truefalse",
                  stem: "1+1=2？",
                  options: ["T", "F"],
                  answer: ["T"],
                },
              ]),
            },
          },
        ],
      }),
      { status: 200 },
    );
  try {
    const result = await service.convert("user-1", "config-1", "请生成一道题");
    assert.equal(result.questions[0].stem, "1+1=2？");
    const respond = globalThis.fetch;
    const image = { type: "image/png", data: "iVBORw0KGgo=" };
    let payload;
    globalThis.fetch = async (url, init) => {
      payload = JSON.parse(String(init?.body)).messages[1].content[1];
      return respond(url, init);
    };
    await service.convert("user-1", "config-1", "", image);
    assert.deepEqual(payload, {
      type: "image_url",
      image_url: { url: `data:image/png;base64,${image.data}` },
    });
    await assert.rejects(
      service.convert("user-1", "config-1", "", {
        ...image,
        type: "image/svg+xml",
      }),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("已保存的密钥无法解密时返回明确错误且不调用上游", async () => {
  const repo = {
    modelConfig: async () => ({
      provider: "openai-compatible",
      model: "mock",
      baseUrl: "https://mock",
      apiKey: "invalid.encrypted.value",
    }),
  } as never;
  const service = aiService(repo);
  let calls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    calls++;
    throw new Error("upstream should not be called");
  };
  const originalError = console.error;
  console.error = () => {};
  try {
    await assert.rejects(service.convert("user-1", "config-1", "测试"), {
      message: "error.ai_key_invalid",
      status: 400,
    });
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalError;
  }
});
