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
import { api, apiStream } from "@/lib/api";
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
  onDelta: (delta: string) => void,
) {
  const messages = messagesSchema.parse(input);
  if (m.storage === "local") {
    const result = await answerQuestion(
      { ...m, apiKey: m.key },
      messages,
      load,
    );
    let content = "";
    for await (const delta of result.stream) {
      content += delta;
      onDelta(delta);
    }
    if (!content.trim()) throw new Error("error.ai_call_failed");
    return { content, sources: await result.sources() };
  }
  const stream = await apiStream("/ai/chat", {
    configId: m.id,
    messages,
  });
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let content = "";
  let sources: string[] = [];
  let receivedDone = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const events = pending.split("\n\n");
      pending = events.pop() ?? "";
      for (const event of events) {
        const data = event
          .split("\n")
          .find((line) => line.startsWith("data: "))
          ?.slice(6);
        if (!data) continue;
        const message = JSON.parse(data) as {
          delta?: string;
          sources?: string[];
          error?: string;
          done?: boolean;
        };
        if (message.error) throw new Error(message.error);
        if (message.delta) {
          content += message.delta;
          onDelta(message.delta);
        }
        if (message.sources) sources = message.sources;
        if (message.done === true) {
          receivedDone = true;
          break;
        }
      }
      if (done || receivedDone) break;
    }
  } finally {
    reader.releaseLock();
  }
  if (!receivedDone || !content.trim()) throw new Error("error.ai_call_failed");
  return { content, sources };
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
