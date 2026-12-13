import { expect, test } from "vitest";

test("fake-indexeddb provides a global IndexedDB implementation", () => {
  expect(globalThis.indexedDB).toBeDefined();
  expect(typeof globalThis.indexedDB.open).toBe("function");
});
