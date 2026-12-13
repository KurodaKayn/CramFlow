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
  messagesSchema,
} from "@cramflow/shared";
import type { WorkspaceRepository } from "../repositories/interfaces";
import { InputError } from "./workspace";

function key() {
  const secret = process.env.AI_CONFIG_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32))
    throw new InputError("请配置至少 32 位 AI_CONFIG_SECRET");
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

export function aiService(repo: WorkspaceRepository) {
  return {
    async configs(userId: string) {
      return repo.modelConfigs(userId);
    },
    async saveConfig(userId: string, input: unknown) {
      if (!input || typeof input !== "object")
        throw new InputError("模型配置无效");
      const value = input as Record<string, unknown>;
      const provider =
        value.provider === "anthropic" ? value.provider : "openai-compatible";
      const model = typeof value.model === "string" ? value.model.trim() : "";
      const baseUrl =
        typeof value.baseUrl === "string"
          ? value.baseUrl.trim().replace(/\/$/, "")
          : "";
      const apiKey =
        typeof value.apiKey === "string" ? value.apiKey.trim() : "";
      if (!model || !baseUrl || !apiKey)
        throw new InputError("模型、接口地址和 API Key 均不能为空");
      if (!URL.canParse(baseUrl) || new URL(baseUrl).protocol !== "https:")
        throw new InputError("远端接口需要 HTTPS");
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
      system?: string,
    ) {
      const messages = messagesSchema.safeParse(input);
      if (!messages.success || typeof configId !== "string")
        throw new InputError("消息格式或长度无效");
      const config = await repo.modelConfig(userId, configId);
      if (!config) throw new InputError("模型配置不存在", 404);
      try {
        return {
          content: await complete(
            { ...config, apiKey: decrypt(config.apiKey) },
            messages.data,
            system,
          ),
        };
      } catch {
        throw new InputError("模型调用失败，请检查配置", 502);
      }
    },
    async convert(userId: string, configId: string, text: string) {
      const { content } = await this.chat(
        userId,
        configId,
        [{ role: "user", content: text }],
        conversionPrompt,
      );
      let parsed: unknown;
      try {
        parsed = JSON.parse(content.replace(/^```json\s*|\s*```$/g, ""));
      } catch {
        throw new InputError("模型返回的不是有效 JSON");
      }
      if (!Array.isArray(parsed) || !parsed.length || parsed.length > 500)
        throw new InputError("模型返回题目数量无效");
      const questions = parsed.map((item) => {
        const result = questionSchema.safeParse(item);
        if (!result.success) throw new InputError("模型返回的题目格式无效");
        return result.data;
      });
      return { questions };
    },
  };
}
