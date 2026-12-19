import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";
import {
  questionSchema,
  complete,
  conversionPrompt,
  answerQuestion,
  type SearchQuestion,
  screenshotSchema,
  screenshotPrompt,
  messagesSchema,
} from "@cramflow/shared";
import { z } from "zod";
import type { WorkspaceRepository } from "../repositories/interfaces";
import { InputError } from "./workspace";

function key() {
  const secret = process.env.AI_CONFIG_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32))
    throw new InputError("error.ai_secret_missing");
  return createHash("sha256")
    .update(secret || "cramflow-development-secret")
    .digest();
}
function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}
function decrypt(value: string) {
  const [iv, tag, encrypted] = value.split(".");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(),
    Buffer.from(iv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

const saveConfigSchema = z
  .unknown()
  .optional()
  .refine(
    (value): value is Record<string, unknown> =>
      !!value && typeof value === "object" && !Array.isArray(value),
    "error.ai_config_invalid",
  )
  .pipe(
    z
      .object({
        provider: z
          .unknown()
          .optional()
          .transform(() => "openai-compatible"),
        model: z.preprocess(
          (value) => (typeof value === "string" ? value.trim() : ""),
          z.string().min(1, "error.ai_fields_required"),
        ),
        baseUrl: z.preprocess(
          (value) =>
            typeof value === "string" ? value.trim().replace(/\/$/, "") : "",
          z.string().min(1, "error.ai_fields_required"),
        ),
        apiKey: z.preprocess(
          (value) => (typeof value === "string" ? value.trim() : ""),
          z.string().min(1, "error.ai_fields_required"),
        ),
      })
      .superRefine((value, ctx) => {
        if (
          !URL.canParse(value.baseUrl) ||
          new URL(value.baseUrl).protocol !== "https:"
        )
          ctx.addIssue({
            code: "custom",
            path: ["baseUrl"],
            message: "error.ai_https_required",
          });
      }),
  );

const chatInputSchema = z.object({
  configId: z.string(),
  messages: messagesSchema,
});

function streamResponse(
  stream: AsyncIterable<string>,
  sources: () => Promise<string[]>,
) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) =>
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
        );
      try {
        for await (const delta of stream) send({ delta });
        send({ sources: await sources() });
        send({ done: true });
      } catch {
        send({ error: "error.ai_call_failed" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

export function aiService(repo: WorkspaceRepository) {
  async function prepare(userId: string, configId: string, input: unknown) {
    const parsed = chatInputSchema.safeParse({ configId, messages: input });
    if (!parsed.success) throw new InputError("error.ai_messages_invalid");
    const config = await repo.modelConfig(userId, parsed.data.configId);
    if (!config) throw new InputError("error.ai_config_not_found", 404);
    try {
      return {
        model: { ...config, apiKey: decrypt(config.apiKey) },
        messages: parsed.data.messages,
      };
    } catch {
      throw new InputError("error.ai_call_failed", 502);
    }
  }

  return {
    async configs(userId: string) {
      return repo.modelConfigs(userId);
    },
    async saveConfig(userId: string, input: unknown) {
      const parsed = saveConfigSchema.safeParse(input);
      if (!parsed.success) throw new InputError(parsed.error.issues[0].message);
      const { provider, model, baseUrl, apiKey } = parsed.data;
      const id = randomUUID();
      await repo.saveModelConfig(userId, {
        id,
        provider,
        model,
        baseUrl,
        apiKey: encrypt(apiKey),
      });
      return { id, provider, model, baseUrl };
    },
    async deleteConfig(userId: string, id: string) {
      await repo.deleteModelConfig(userId, id);
    },
    async chat(
      userId: string,
      configId: string,
      input: unknown,
      context: { load: () => Promise<SearchQuestion[]> },
    ): Promise<Response> {
      const { model, messages } = await prepare(userId, configId, input);
      try {
        const result = await answerQuestion(model, messages, context.load);
        return streamResponse(result.stream, result.sources);
      } catch {
        throw new InputError("error.ai_call_failed", 502);
      }
    },
    async convert(
      userId: string,
      configId: string,
      text: string,
      image?: unknown,
    ) {
      const parsedImage = screenshotSchema.optional().safeParse(image);
      if (!parsedImage.success)
        throw new InputError("error.ai_messages_invalid");
      const { model, messages } = await prepare(userId, configId, [
        { role: "user", content: parsedImage.data ? screenshotPrompt : text },
      ]);
      try {
        const content = await complete(
          model,
          messages,
          conversionPrompt,
          false,
          parsedImage.data,
        );
        let parsed: unknown;
        try {
          parsed = JSON.parse(content.replace(/^```json\s*|\s*```$/g, ""));
        } catch {
          throw new InputError("error.ai_not_json");
        }
        const list = z.array(z.unknown()).min(1).max(500).safeParse(parsed);
        if (!list.success) throw new InputError("error.ai_invalid_count");
        const questions = list.data.map((item) => {
          const result = questionSchema.safeParse(item);
          if (!result.success) throw new InputError("error.ai_invalid_format");
          return result.data;
        });
        return { questions };
      } catch (error) {
        if (error instanceof InputError) throw error;
        throw new InputError("error.ai_call_failed", 502);
      }
    },
  };
}
