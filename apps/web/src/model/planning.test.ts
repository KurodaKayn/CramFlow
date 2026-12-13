import { expect, test } from "vitest";
import { after, dateKey } from "@/model/planning";

test("dateKey pads month and day", () => {
  expect(dateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  expect(dateKey(new Date(2026, 11, 31))).toBe("2026-12-31");
});

test("after shifts days across month boundaries", () => {
  expect(dateKey(after(new Date(2026, 0, 31), 1))).toBe("2026-02-01");
  expect(dateKey(after(new Date(2026, 2, 1), -1))).toBe("2026-02-28");
});
