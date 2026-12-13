import { z } from "zod";
export const messagesSchema = z
  .array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().trim().min(1).max(100000),
    }),
  )
  .min(1)
  .max(24)
  .refine((m) => m.reduce((n, r) => n + r.content.length, 0) <= 160000);
export type Messages = z.infer<typeof messagesSchema>;
export const conversionPrompt =
  "将输入转换为 JSON 数组。每项 type 为单选题、多选题、判断题、填空题或简答题；stem 字符串、options 字符串数组、answer 字符串数组（选择用大写字母，判断用正确或错误）、explanation 字符串、tags 字符串数组、difficulty 简单或中等或困难。只输出 JSON。";
export async function complete(
  config: { provider: string; model: string; baseUrl: string; apiKey: string },
  messages: Messages,
  system = "你是学习助手。用中文回答。",
  browser = false,
) {
  const claude = config.provider === "anthropic";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (claude) {
    headers["x-api-key"] = config.apiKey;
    headers["anthropic-version"] = "2023-06-01";
    if (browser) headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else headers.Authorization = `Bearer ${config.apiKey}`;
  const response = await fetch(
    config.baseUrl + (claude ? "/messages" : "/chat/completions"),
    {
      method: "POST",
      headers,
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.timeout(90000),
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        ...(claude
          ? { max_tokens: 8192, system, messages }
          : { messages: [{ role: "system", content: system }, ...messages] }),
      }),
    },
  );
  if (!response.ok) throw new Error("模型请求失败 " + response.status);
  const data = z
    .object({
      choices: z
        .array(z.object({ message: z.object({ content: z.string() }) }))
        .optional(),
      content: z.array(z.object({ text: z.string().optional() })).optional(),
    })
    .parse(await response.json());
  const text = claude
    ? data.content?.map((c: { text?: string }) => c.text).join("")
    : data.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("模型返回为空");
  return text.trim();
}
