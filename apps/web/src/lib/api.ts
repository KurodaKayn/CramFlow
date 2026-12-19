import { runtime } from "./runtime";

export function api<T>(path: string, method = "GET", body?: unknown) {
  return runtime.request<T>(path, method, body);
}

export function apiStream(path: string, body: unknown) {
  return runtime.stream(path, body);
}
