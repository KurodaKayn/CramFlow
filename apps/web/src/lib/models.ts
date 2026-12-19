import {
  complete,
  conversionPrompt,
  screenshotPrompt,
  type Screenshot,
  messagesSchema,
  answerQuestion,
  type SearchQuestion,
  type Messages,
  questionSchema,
} from "@cramflow/shared";
import { get, set, del, keys } from "idb-keyval";
import { api } from "./api";
import { modelConfigSchema } from "./validation";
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
  const parsed = modelConfigSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  const { provider, baseUrl, model, key, storage } = parsed.data;
  if (storage === "local") {
    const item = {
      provider,
      baseUrl,
      model,
      key,
      storage,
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
      apiKey: key,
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
export async function chat(
  m: Model,
  input: Messages,
  load: () => Promise<SearchQuestion[]>,
) {
  const messages = messagesSchema.parse(input);
  return m.storage === "local"
    ? answerQuestion({ ...m, apiKey: m.key }, messages, load, true)
    : api<{ content: string; sources: string[] }>("/ai/chat", "POST", {
        configId: m.id,
        messages,
      });
}
export async function convert(m: Model, text: string, image?: Screenshot) {
  if (m.storage === "remote")
    return api<{ questions: unknown[] }>("/ai/convert", "POST", {
      configId: m.id,
      text: image ? undefined : text,
      image,
    });
  const response = await complete(
    { ...m, apiKey: m.key },
    messagesSchema.parse([
      { role: "user", content: image ? screenshotPrompt : text },
    ]),
    conversionPrompt,
    true,
    image,
  );
  return {
    questions: questionSchema
      .array()
      .min(1)
      .max(500)
      .parse(JSON.parse(response.replace(/^```json\s*|\s*```$/g, ""))),
  };
}
