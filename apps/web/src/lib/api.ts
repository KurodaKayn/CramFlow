import { translateError } from "@/lib/i18n";

export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    // 带上状态码，调用方才能区分“重试可能成功”和“重试也没用”
    const error = new Error(
      translateError(data.error ?? "error.server_unavailable"),
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data as T;
}
