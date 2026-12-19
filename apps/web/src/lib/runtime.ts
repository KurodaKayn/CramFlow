import { localDb, type localStore } from "./local-db";
import { translateError } from "./i18n";

export type LocalStoreAdapter = ReturnType<typeof localStore>;

export interface RuntimeAdapter {
  local: LocalStoreAdapter;
  request<T>(path: string, method?: string, body?: unknown): Promise<T>;
  stream(path: string, body: unknown): Promise<ReadableStream<Uint8Array>>;
}

async function send(path: string, method: string, body?: unknown) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    // 同步队列靠状态码区分拒绝写入和可重试错误。
    throw Object.assign(
      new Error(translateError(data?.error ?? "error.server_unavailable")),
      { status: response.status },
    );
  }
  return response;
}

export class WebHttpAdapter implements RuntimeAdapter {
  constructor(readonly local: LocalStoreAdapter) {}

  async request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    return (await send(path, method, body)).json();
  }

  async stream(path: string, body: unknown) {
    const response = await send(path, "POST", body);
    if (!response.body)
      throw new Error(translateError("error.server_unavailable"));
    return response.body;
  }
}

export const runtime: RuntimeAdapter = new WebHttpAdapter(localDb);
