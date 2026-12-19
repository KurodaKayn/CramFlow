import { afterEach, describe, expect, it, vi } from "vitest";
import { apiStream } from "@/lib/api";
import { chat, type Model } from "./models";
import type { Messages } from "@cramflow/shared";

vi.mock("@/lib/api", () => ({
  api: vi.fn(),
  apiStream: vi.fn(),
}));

const model: Model = {
  id: "remote-1",
  provider: "openai-compatible",
  model: "mock",
  baseUrl: "https://example.test/v1",
  key: "",
  storage: "remote",
};
const messages: Messages = [{ role: "user", content: "hello" }];
const encoder = new TextEncoder();
const frame = (value: unknown) => `data: ${JSON.stringify(value)}\n\n`;

function streamOf(...chunks: string[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

afterEach(() => vi.clearAllMocks());

describe("remote assistant stream", () => {
  it("delivers incremental text and returns sources after the done frame", async () => {
    vi.mocked(apiStream).mockResolvedValue(
      streamOf(
        frame({ delta: "first " }),
        frame({ delta: "answer" }),
        frame({ sources: ["question stem"] }),
        frame({ done: true }),
      ),
    );
    const deltas: string[] = [];
    await expect(
      chat(model, messages, vi.fn(), (delta) => deltas.push(delta)),
    ).resolves.toEqual({ content: "first answer", sources: ["question stem"] });
    expect(deltas).toEqual(["first ", "answer"]);
  });

  it("rejects a truncated stream without a done frame", async () => {
    vi.mocked(apiStream).mockResolvedValue(
      streamOf(
        frame({ delta: "partial answer" }),
        frame({ sources: ["stem"] }),
      ),
    );
    const deltas: string[] = [];
    await expect(
      chat(model, messages, vi.fn(), (delta) => deltas.push(delta)),
    ).rejects.toThrow("error.ai_call_failed");
    expect(deltas).toEqual(["partial answer"]);
  });

  it("surfaces a stream error even after receiving text", async () => {
    vi.mocked(apiStream).mockResolvedValue(
      streamOf(
        frame({ delta: "partial answer" }),
        frame({ error: "error.ai_call_failed" }),
      ),
    );
    await expect(chat(model, messages, vi.fn(), vi.fn())).rejects.toThrow(
      "error.ai_call_failed",
    );
  });
});
