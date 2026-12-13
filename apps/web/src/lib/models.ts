import {
  complete,
  conversionPrompt,
  messagesSchema,
  type Messages,
  questionSchema,
} from "@cramflow/shared";
import { get, set, del, keys } from "idb-keyval";
import { api } from "./api";
export type Model = {
  id: string;
  provider: string;
  model: string;
  baseUrl: string;
  key: string;
  storage: "local" | "remote";
};
export async function models(owner: string) {
  async function local() {
    return Promise.all(
      (await keys())
        .filter((k) => String(k).startsWith(`model:${owner}:`))
        .map((k) => get<Model>(k)),
    );
  }
  const [hosted, device] = await Promise.allSettled([
    api<Model[]>("/ai/configs"),
    local(),
  ]);
  const result: Model[] = [];
  if (hosted.status === "fulfilled")
    result.push(
      ...hosted.value.map((m): Model => ({ ...m, key: "", storage: "remote" })),
    );
  if (device.status === "fulfilled")
    result.push(...device.value.filter((m): m is Model => !!m));
  if (!result.length && hosted.status === "rejected") throw hosted.reason;
  return result;
}
export async function saveModel(
  owner: string,
  input: Omit<Model, "id">,
): Promise<Model> {
  let provider = "openai";
  if (input.provider === "anthropic" || input.provider === "custom")
    provider = input.provider;
  const baseUrl = input.baseUrl.trim().replace(/\/$/, "");
  if (new URL(baseUrl).protocol !== "https:")
    throw new Error("error.ai_https_required");
  const model = input.model.trim();
  if (input.storage === "local") {
    const item = {
      ...input,
      provider,
      baseUrl,
      model,
      id: crypto.randomUUID(),
    };
    await set(`model:${owner}:${item.id}`, item);
    return item;
  }
  return {
    ...(await api<Model>("/ai/configs", "POST", {
      model,
      provider,
      baseUrl,
      apiKey: input.key,
    })),
    key: "",
    storage: "remote",
  };
}
export function removeModel(owner: string, item: Model) {
  return item.storage === "local"
    ? del(`model:${owner}:${item.id}`)
    : api<void>(`/ai/configs/${item.id}`, "DELETE", {});
}
export async function chat(m: Model, input: Messages) {
  const messages = messagesSchema.parse(input);
  return m.storage === "local"
    ? complete({ ...m, apiKey: m.key }, messages, undefined, true)
    : (
        await api<{ content: string }>("/ai/chat", "POST", {
          configId: m.id,
          messages,
        })
      ).content;
}
export async function convert(m: Model, text: string) {
  if (m.storage === "remote")
    return api<{ questions: unknown[] }>("/ai/convert", "POST", {
      configId: m.id,
      text,
    });
  const response = await complete(
    { ...m, apiKey: m.key },
    messagesSchema.parse([{ role: "user", content: text }]),
    conversionPrompt,
    true,
  );
  return {
    questions: questionSchema
      .array()
      .min(1)
      .max(500)
      .parse(JSON.parse(response.replace(/^```json\s*|\s*```$/g, ""))),
  };
}
