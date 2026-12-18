import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { expect, it } from "vitest";
import { routeTree } from "./App";
import { position, type PracticeData } from "@/features/practice";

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
