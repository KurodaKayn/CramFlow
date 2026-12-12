import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { questionSchema } from "@cramflow/shared";
import type { WorkspaceRepository } from "../repositories/interfaces";
import { InputError } from "./workspace";

const key = () =>
  createHash("sha256")
    .update(process.env.AI_CONFIG_SECRET ?? "cramflow-development-secret")
    .digest();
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
        value.provider === "openai-compatible"
          ? value.provider
          : "openai-compatible";
      const model = typeof value.model === "string" ? value.model.trim() : "";
      const baseUrl =
        typeof value.baseUrl === "string"
          ? value.baseUrl.trim().replace(/\/$/, "")
          : "";
      const apiKey =
        typeof value.apiKey === "string" ? value.apiKey.trim() : "";
      if (!model || !baseUrl || !apiKey)
        throw new InputError("模型、接口地址和 API Key 均不能为空");
      const id =
        typeof value.id === "string" && value.id ? value.id : randomUUID();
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
    async convert(userId: string, configId: string, text: string) {
      if (!text.trim() || text.length > 100_000)
        throw new InputError("文本不能为空且不能超过 100000 字符");
      const config = await repo.modelConfig(userId, configId);
      if (!config) throw new InputError("模型配置不存在", 404);
      let response: Response;
      try {
        response = await fetch(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${decrypt(config.apiKey)}`,
          },
          body: JSON.stringify({
            model: config.model,
            temperature: 0.2,
            messages: [
              {
                role: "system",
                content:
                  "将输入转换为 JSON 数组。每项必须符合：type 为单选题、多选题、判断题、填空题或简答题；包含 stem、options、answer、explanation、tags、difficulty。只输出 JSON，不要 Markdown。",
              },
              { role: "user", content: text },
            ],
          }),
        });
      } catch {
        throw new InputError("模型服务连接失败", 502);
      }
      if (!response.ok) throw new InputError("模型服务请求失败", 502);
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) throw new InputError("模型未返回题目");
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
