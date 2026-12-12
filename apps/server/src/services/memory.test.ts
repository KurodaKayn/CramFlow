import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryCard, retention, reviewGain } from "@cramflow/shared";

test("FSRS replays chronological instants and predicts forgetting", () => {
  const first = { at: "2026-12-10T10:00:00+08:00", rating: 3 as const };
  const second = { at: "2026-12-10T05:00:00Z", rating: 1 as const };
  const card = memoryCard([second, first])!;
  assert.deepEqual(card, memoryCard([first, second]));
  assert.equal(
    card.last_review?.toISOString(),
    new Date(second.at).toISOString(),
  );
  assert.equal(card.reps, 2);
  assert.equal(memoryCard([]), null);
  assert.equal(retention(null, new Date()), 0);
  const now = new Date("2026-12-12T00:00:00Z");
  const target = new Date("2026-12-25T00:00:00Z");
  assert.ok(retention(card, now) > retention(card, target));
  assert.ok(reviewGain(card, now, target) > 0);
  assert.throws(() => memoryCard([{ at: "invalid", rating: 3 }]));
});
