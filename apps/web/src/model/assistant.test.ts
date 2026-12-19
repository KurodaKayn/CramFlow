import { beforeEach, expect, test } from "vitest";
import { useAssistantStore } from "./assistant";

beforeEach(() => {
  localStorage.clear();
  useAssistantStore.setState({ owner: "", sessions: [], activeId: null });
});

test("session lifecycle persists messages and active session per owner", () => {
  useAssistantStore.getState().load("user-1");
  const first = useAssistantStore
    .getState()
    .create({ questionId: "q1", title: "Question" });
  const second = useAssistantStore.getState().create();
  expect(useAssistantStore.getState().activeId).toBe(second);

  useAssistantStore.getState().update(second, {
    title: "Hi",
    messages: [
      { role: "user", content: "hello" },
      { role: "assistant", content: "[1]", sources: ["题干"] },
    ],
  });
  useAssistantStore.getState().select(first);
  expect(useAssistantStore.getState().activeId).toBe(first);

  useAssistantStore.getState().remove(first);
  expect(useAssistantStore.getState().activeId).toBe(second);
  expect(
    useAssistantStore.getState().sessions.some((s) => s.id === first),
  ).toBe(false);

  useAssistantStore.setState({ owner: "", sessions: [], activeId: null });
  useAssistantStore.getState().load("user-1");
  expect(useAssistantStore.getState().sessions).toHaveLength(1);
  expect(useAssistantStore.getState().sessions[0].messages[1].sources).toEqual([
    "题干",
  ]);
  expect(useAssistantStore.getState().activeId).toBe(second);
  expect(useAssistantStore.getState().sessions[0]?.messages[0]?.content).toBe(
    "hello",
  );
});

test("ensure creates one empty session and reuses the active one", () => {
  useAssistantStore.getState().load("user-2");
  const id = useAssistantStore.getState().ensure();
  expect(useAssistantStore.getState().sessions).toHaveLength(1);
  expect(useAssistantStore.getState().activeId).toBe(id);
  expect(useAssistantStore.getState().ensure()).toBe(id);
  expect(useAssistantStore.getState().sessions).toHaveLength(1);
});

test("sessions of different owners stay isolated", () => {
  useAssistantStore.getState().load("user-a");
  useAssistantStore.getState().create();
  useAssistantStore.setState({ owner: "", sessions: [], activeId: null });
  useAssistantStore.getState().load("user-b");
  expect(useAssistantStore.getState().sessions).toHaveLength(0);
});
