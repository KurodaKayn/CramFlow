import { expect, test, vi } from "vitest";
import { api } from "@/lib/api";
import {
  activityQuery,
  planQuery,
  preferencesQuery,
  projectsQuery,
  queryKeys,
  questionsQuery,
} from "@/lib/queries";

vi.mock("@/lib/api", () => ({ api: vi.fn(async () => []) }));

test("query keys stay isolated per owner", () => {
  expect(queryKeys.projects("user-a")).not.toEqual(
    queryKeys.projects("user-b"),
  );
  expect(queryKeys.questions("user-a")).toEqual(["questions", "user-a"]);
  expect(queryKeys.activity("user-a")).toEqual(["activity", "user-a"]);
  expect(queryKeys.preferences("user-a")).toEqual(["preferences", "user-a"]);
});

test("disabled without an owner", () => {
  expect(projectsQuery("").enabled).toBe(false);
  expect(questionsQuery("").enabled).toBe(false);
  expect(activityQuery("").enabled).toBe(false);
  expect(preferencesQuery("").enabled).toBe(false);
});

test("each query hits its own endpoint", async () => {
  const context = {} as never;
  await projectsQuery("user-a").queryFn!(context);
  await questionsQuery("user-a").queryFn!(context);
  await activityQuery("user-a").queryFn!(context);
  await preferencesQuery("user-a").queryFn!(context);
  expect(api).toHaveBeenNthCalledWith(1, "/projects");
  expect(api).toHaveBeenNthCalledWith(2, "/questions");
  expect(api).toHaveBeenNthCalledWith(3, "/activity");
  expect(api).toHaveBeenNthCalledWith(4, "/preferences");
});

test("the plan key covers every simulation input", () => {
  const base = queryKeys.plan("user-a", 7, 45, { q1: "2026-12-20" });
  expect(base).not.toEqual(
    queryKeys.plan("user-b", 7, 45, { q1: "2026-12-20" }),
  );
  expect(base).not.toEqual(
    queryKeys.plan("user-a", 8, 45, { q1: "2026-12-20" }),
  );
  expect(base).not.toEqual(
    queryKeys.plan("user-a", 7, 90, { q1: "2026-12-20" }),
  );
  expect(base).not.toEqual(queryKeys.plan("user-a", 7, 45, {}));
  expect(planQuery("", 1, 45, {}).enabled).toBe(false);
});

test("the plan query posts its simulation inputs", async () => {
  const moves = { q1: "2026-12-20" };
  await planQuery("user-a", 7, 45, moves).queryFn!({} as never);
  expect(api).toHaveBeenLastCalledWith(
    "/plan",
    "POST",
    expect.objectContaining({
      days: 7,
      minutes: 45,
      moves,
      offset: -new Date().getTimezoneOffset(),
    }),
  );
});
