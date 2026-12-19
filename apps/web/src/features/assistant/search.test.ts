import { answerQuestion, searchQuestions } from "@cramflow/shared";
import { it, expect, vi } from "vitest";
const q = {
  stem: "HTTP 状态码",
  options: ["成功"],
  tags: ["网络"],
  answer: ["A"],
  explanation: "解析",
  privateNote: "hidden",
};
it("题干优先，最多五题，不返回私人字段", () => {
  const hits = searchQuestions(
    [...Array(6).fill({ ...q, stem: "网络" }), q],
    ["http", "成功"],
  );
  expect(hits).toHaveLength(5);
  expect(hits[0].stem).toBe(q.stem);
  expect(hits[0]).not.toHaveProperty("privateNote");
  expect(searchQuestions([q], ["未知"])).toEqual([]);
});
it("标签和选项不能拼成一个命中词", () => {
  expect(searchQuestions([q], ["网络成功"])).toEqual([]);
});
it("SDK 先调用唯一只读工具，再根据结果回答", async () => {
  const load = vi.fn(async () => [q, { ...q, options: ["失败"] }]);
  const bodies: string[] = [];
  const request = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (_, init) => {
      bodies.push(String(init?.body));
      const first = bodies.length === 1;
      const chunk = (delta: unknown, finish_reason: string | null = null) =>
        `data: ${JSON.stringify({
          id: "mock",
          object: "chat.completion.chunk",
          created: 1,
          model: "mock",
          choices: [{ index: 0, delta, finish_reason }],
        })}\n\n`;
      const body = first
        ? chunk({
            tool_calls: [
              {
                index: 0,
                id: "call_1",
                type: "function",
                function: {
                  name: "search_questions",
                  arguments: JSON.stringify({ keywords: ["网络"] }),
                },
              },
            ],
          }) + chunk({}, "tool_calls")
        : chunk({ content: "答案" }) +
          chunk({ content: " [1]" }) +
          chunk({}, "stop");
      return new Response(body + "data: [DONE]\n\n", {
        headers: { "Content-Type": "text/event-stream" },
      });
    });
  try {
    const response = await answerQuestion(
      {
        provider: "openai",
        model: "mock",
        baseUrl: "https://example.test/v1",
        apiKey: "mock",
      },
      [{ role: "user", content: "查找网络" }],
      load,
    );
    let content = "";
    for await (const delta of response.stream) content += delta;
    expect(content).toBe("答案 [1]");
    expect(await response.sources()).toEqual([q.stem, q.stem]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(JSON.parse(bodies[0]).tools).toHaveLength(1);
    expect(bodies[0]).not.toContain(q.stem);
    expect(bodies[1]).toContain(q.stem);
  } finally {
    request.mockRestore();
  }
});
