import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { expect, it } from "vitest";
import { routeTree } from "./App";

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
