import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { expect, it } from "vitest";
import { routeTree } from "./App";
import { memorySearch } from "@/features/banks";
import {
  position,
  practiceSearch,
  type PracticeData,
} from "@/features/practice";

async function open(url: string) {
  const history = createMemoryHistory({ initialEntries: [url] });
  const router = createRouter({ routeTree, history });
  await router.load();
  return router;
}

it("保留题库嵌套路由和错题练习入口", async () => {
  const router = await open("/banks/b1/practice?mode=mistakes");
  expect(router.state.matches.at(-1)).toMatchObject({
    routeId: "/auth/layout/banks/$bankId/practice",
    params: { bankId: "b1" },
    search: { mode: "mistakes" },
  });
  expect(router.buildLocation({ to: "/today" }).href).toBe("/today");
});

it("临时练习配置变化保持入口路径，切换题库则离开原入口", async () => {
  const router = await open("/banks/b1/practice?count=10");
  const target = (bankId: string) =>
    router.buildLocation({
      to: "/banks/$bankId/practice",
      params: { bankId },
      search: { count: 12 },
    });
  expect(target("b1").pathname).toBe(router.state.location.pathname);
  expect(target("b2").pathname).not.toBe(router.state.location.pathname);
});

it.each(["/today/b1/s1", "/banks/b1/practice/s1", "/banks/b1/confusables/s1"])(
  "刷新 %s 保留项目、会话和当前题目",
  async (path) => {
    const router = await open(`${path}?question=3`);
    expect(router.state.matches.at(-1)).toMatchObject({
      params: { bankId: "b1", sessionId: "s1" },
      search: { question: 3 },
    });
    const done = await open(`${path}?question=done`);
    expect(done.state.matches.at(-1)?.search).toMatchObject({
      question: "done",
    });
  },
);
it.each([
  ["/dashboard?range=30", { range: 30 }],
  ["/assistant?chat=chat-a", { chat: "chat-a" }],
  ["/assistant?question=q1", { question: "q1" }],
  ["/banks?layout=grid&q=math", { layout: "grid", q: "math" }],
  ["/banks/b1?at=2099-02-14", { at: "2099-02-14" }],
  [
    "/banks/b1/questions?q=test&type=essay&status=unseen",
    { q: "test", type: "essay", status: "unseen" },
  ],
  ["/banks/b1/mistakes?q=test", { q: "test" }],
  [
    "/banks/b1/practice?count=12&shuffle=false&type=single",
    { count: 12, shuffle: false, type: "single" },
  ],
])("刷新后恢复有效的视图参数 %s", async (url, expected) => {
  const router = await open(url);
  expect(router.state.matches.at(-1)?.search).toMatchObject(expected);
});

it("过期和不存在的预测日期回到默认日期", () => {
  expect(memorySearch({ at: "2000-01-01" }).at).toBeUndefined();
  expect(memorySearch({ at: "2099-02-30" }).at).toBeUndefined();
});

it("忽略不支持的临时练习配置", () => {
  expect(
    practiceSearch({ count: 99, shuffle: "yes", type: "unknown" }),
  ).toMatchObject({ count: undefined, shuffle: undefined, type: undefined });
});

it("服务端进度转换成从 1 开始的题号或结算状态", () => {
  const session: PracticeData = {
    id: "s1",
    bankId: "b1",
    questions: Array(3),
    results: {},
    cursor: 2,
  };
  expect(position(session)).toBe(3);
  expect(position({ ...session, cursor: 3 })).toBe("done");
});
