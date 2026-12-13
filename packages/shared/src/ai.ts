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

/** AI-generated questions MUST use canonical English type/difficulty values. */
export const conversionPrompt =
  "Convert the input into a JSON array. Each item: type must be one of single, multiple, truefalse, blank, or essay; stem string; options string array; answer string array (choice questions use uppercase A–Z, truefalse uses T or F); explanation string; tags string array; difficulty one of easy, medium, hard. Output only JSON, no extra text.";

export async function complete(
  config: { provider: string; model: string; baseUrl: string; apiKey: string },
  messages: Messages,
  system = "You are a learning assistant. Answer in the user's language.",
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
  if (!response.ok) throw new Error("ai.request_failed");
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
  if (typeof text !== "string" || !text.trim())
    throw new Error("ai.empty_response");
  return text.trim();
}
