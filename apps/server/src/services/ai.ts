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
  type Screenshot,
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
          .transform((value) =>
            value === "anthropic" ? "anthropic" : "openai-compatible",
          ),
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

export function aiService(repo: WorkspaceRepository) {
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
      context:
        | { load: () => Promise<SearchQuestion[]> }
        | { image?: Screenshot },
    ) {
      const parsed = chatInputSchema.safeParse({ configId, messages: input });
      if (!parsed.success) throw new InputError("error.ai_messages_invalid");
      const config = await repo.modelConfig(userId, parsed.data.configId);
      if (!config) throw new InputError("error.ai_config_not_found", 404);
      try {
        const model = { ...config, apiKey: decrypt(config.apiKey) };
        if ("load" in context)
          return await answerQuestion(
            model,
            parsed.data.messages,
            context.load,
          );
        return {
          content: await complete(
            model,
            parsed.data.messages,
            conversionPrompt,
            false,
            context.image,
          ),
        };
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
      const { content } = await this.chat(
        userId,
        configId,
        [{ role: "user", content: parsedImage.data ? screenshotPrompt : text }],
        { image: parsedImage.data },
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
    },
  };
}
