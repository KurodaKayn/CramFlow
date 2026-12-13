import type { MemoryReview } from "@cramflow/shared";
export type Activity = MemoryReview & { id: string; correct: boolean };
export function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function after(now: Date, n: number) {
  const d = new Date(now);
  d.setDate(d.getDate() + n);
  return d;
}
