import { afterEach, expect, test, vi } from "vitest";
import { api, apiStream } from "./api";

vi.mock("./i18n", () => ({ translateError: (key: string) => key }));
afterEach(() => vi.unstubAllGlobals());

test("应用请求使用同源 JSON，写入失败保留状态码", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValueOnce(
      Response.json({ error: "error.conflict" }, { status: 409 }),
    );
  vi.stubGlobal("fetch", fetch);
  await expect(api("/plan", "POST", { offset: 480 })).resolves.toEqual({
    ok: true,
  });
  expect(fetch).toHaveBeenCalledWith(
    "/api/plan",
    expect.objectContaining({
      method: "POST",
      credentials: "same-origin",
      body: '{"offset":480}',
    }),
  );
  await expect(api("/projects/p", "PATCH", {})).rejects.toMatchObject({
    message: "error.conflict",
    status: 409,
  });
});

test("流式请求不等待整个响应结束", async () => {
  const stream = new TransformStream<Uint8Array, Uint8Array>();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(stream.readable)),
  );
  const reader = (await apiStream("/ai/chat", {})).getReader();
  const writer = stream.writable.getWriter();
  const first = reader.read();
  await writer.write(new Uint8Array([1]));
  expect(await first).toEqual({ value: new Uint8Array([1]), done: false });
  await writer.close();
});
