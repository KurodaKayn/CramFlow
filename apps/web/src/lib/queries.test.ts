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

test("plans are scoped to the current account and local day", async () => {
  expect(queryKeys.plan("user-a")).not.toEqual(queryKeys.plan("user-b"));
  expect(planQuery("").enabled).toBe(false);
  await planQuery("user-a").queryFn!({} as never);
  expect(api).toHaveBeenLastCalledWith("/plan", "POST", {
    offset: -new Date().getTimezoneOffset(),
  });
});
