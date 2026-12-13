import {
  memoryCard,
  retention,
  reviewGain,
  type MemoryReview,
} from "@cramflow/shared";
import type { Bank, Question } from "./mock-data";
export type Activity = MemoryReview & { id: string; correct: boolean };
export function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function after(now: Date, n: number) {
  const d = new Date(now);
  d.setDate(d.getDate() + n);
  return d;
}
export function plan(
  banks: Pick<Bank, "id" | "examDate" | "targetScore">[],
  questions: Pick<Question, "id" | "bankId">[],
  activity: Activity[],
  minutes: number,
  moves: Record<string, string>,
  days = 1,
  now = new Date(),
) {
  const histories = new Map<string, MemoryReview[]>();
  const done = new Set<string>();
  const today = dateKey(now);
  for (const r of activity) {
    if (new Date(r.at) > now) continue;
    const h = histories.get(r.id) ?? [];
    h.push(r);
    histories.set(r.id, h);
    if (dateKey(new Date(r.at)) === today) done.add(r.id);
  }
  const items = questions.map(({ id, bankId }) => ({
    id,
    bankId,
    card: memoryCard(histories.get(id) ?? []),
  }));
  const groups = banks.map((b) => ({
    ...b,
    items: items.filter((q) => q.bankId === b.id),
  }));
  const capacity = Math.floor(minutes / 1.5);
  return Array.from({ length: days }, (_, i) => {
    const at = after(now, i),
      day = dateKey(at);
    const completed = items.filter((q) => !i && done.has(q.id));
    const projects = groups.map((b) => {
      const target =
        b.examDate && b.examDate >= day
          ? new Date(`${b.examDate}T23:59:59`)
          : after(at, 7);
      const score =
        (b.items.reduce((s, q) => s + retention(q.card, target), 0) * 100) /
        (b.items.length || 1);
      const weight = 1 + Math.max(0, b.targetScore - score) / 100;
      const candidates = b.items
        .filter(
          (q) => (i || !done.has(q.id)) && (!moves[q.id] || moves[q.id] <= day),
        )
        .map((q) => {
          const gain = q.card
            ? reviewGain(q.card, at, target)
            : retention(
                memoryCard([{ at: at.toISOString(), rating: 3 }]),
                target,
              );
          return {
            id: q.id,
            bankId: q.bankId,
            isNew: !q.card,
            gain,
            priority:
              (moves[q.id] &&
              !histories
                .get(q.id)
                ?.some((r) => dateKey(new Date(r.at)) >= moves[q.id])
                ? 10
                : 0) +
              gain * weight,
          };
        });
      return {
        id: b.id,
        score: Math.round(score),
        targetDate: dateKey(target),
        completed: completed.filter((q) => q.bankId === b.id).length,
        candidates,
      };
    });
    const queue = projects
      .flatMap((p) => p.candidates)
      .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
      .slice(0, Math.max(0, capacity - completed.length));
    const selected = new Set(queue.map((q) => q.id));
    if (i < days - 1)
      for (const q of items)
        if (selected.has(q.id)) {
          const h = histories.get(q.id) ?? [];
          h.push({ at: at.toISOString(), rating: 3 });
          histories.set(q.id, h);
          q.card = memoryCard(h);
        }
    return {
      day,
      queue,
      completed: completed.length,
      projects: projects.map(
        ({ id, score, completed, candidates, targetDate }) => ({
          targetDate,
          id,
          score,
          completed,
          remaining: candidates.filter((q) => selected.has(q.id)).length,
        }),
      ),
    };
  });
}
