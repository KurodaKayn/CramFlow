import {
  memoryCard,
  retention,
  reviewGain,
  type MemoryReview,
} from "@cramflow/shared";
import { z } from "zod";
import type { Practice } from "../types/practice";
import { InputError } from "./workspace";

export function dayKey(at: Date, offset = 0) {
  return new Date(at.getTime() + offset * 60_000).toISOString().slice(0, 10);
}

function shift(day: string, days: number) {
  return dayKey(new Date(Date.parse(day) + days * 86400000));
}

const planRequestSchema = z.object({
  offset: z
    .unknown()
    .optional()
    .transform((value, ctx) => {
      if (value === undefined) return 0;
      if (
        typeof value === "number" &&
        Number.isInteger(value) &&
        Math.abs(value) <= 840
      )
        return value;
      ctx.addIssue({ code: "custom", message: "error.plan_invalid" });
      return z.NEVER;
    }),
});

export function planRequest(input: unknown) {
  const parsed = planRequestSchema.safeParse(input);
  if (!parsed.success) throw new InputError("error.plan_invalid");
  return parsed.data;
}

type Project = {
  id: string;
  planId?: unknown;
  examDate?: unknown;
  targetScore?: unknown;
};
type Item = { id: string; bankId: string };
type Review = MemoryReview & { correct: boolean; day: string };

function interval(history: Review[]) {
  let streak = 0;
  while (history.at(-1 - streak)?.correct) streak++;
  if (streak === history.length) return streak === 1 ? 10 : null;
  return [1, 2, 4, 8][streak] ?? null;
}

export function planDays(
  questions: Item[],
  projects: Project[],
  sessions: Practice[],
  { offset = 0, now = new Date() }: { offset?: number; now?: Date } = {},
) {
  const today = dayKey(now, offset);
  const queue: Item[] = [];
  const active = projects.flatMap(({ id, planId, examDate, targetScore }) => {
    if (
      typeof planId !== "string" ||
      !planId ||
      typeof examDate !== "string" ||
      examDate <= today ||
      typeof targetScore !== "number"
    )
      return [];
    const target = new Date(
      Date.parse(`${examDate}T23:59:59.999Z`) - offset * 60_000,
    );
    const finalDate = shift(examDate, -2);
    const histories = new Map<string, Review[]>();
    for (const session of sessions) {
      if (session.bankId !== id || session.planId !== planId) continue;
      for (const [questionId, result] of Object.entries(session.results)) {
        const at = new Date(result.at);
        if (!(at <= now)) continue;
        const history = histories.get(questionId) ?? [];
        history.push({
          at: at.toISOString(),
          day: dayKey(at, offset),
          correct: result.correct,
          rating: result.rating as Review["rating"],
        });
        histories.set(questionId, history);
      }
    }
    const items = questions
      .filter((q) => q.bankId === id)
      .map((q) => {
        const history = (histories.get(q.id) ?? []).sort((a, b) =>
          a.at.localeCompare(b.at),
        );
        return { id: q.id, history, card: memoryCard(history) };
      });
    const score =
      (items.reduce((sum, i) => sum + retention(i.card, target), 0) * 100) /
      (items.length || 1);
    const due: { id: string; gain: number; required: boolean }[] = [];
    let completed = 0;
    let nextDate: string | null = finalDate > today ? finalDate : null;
    for (const item of items) {
      const last = item.history.at(-1);
      const done = last?.day === today;
      if (done) completed++;
      // 考前全刷覆盖普通到期日，次日只补漏和错题，包括临时加入的项目。
      const required =
        !last || !last.correct || (last.day < finalDate && today >= finalDate);
      let date: string | null = null;
      if (today >= finalDate) {
        if (!done && required) date = today;
        if (done && !last.correct && today === finalDate)
          date = shift(today, 1);
      } else if (!last) date = today;
      else if (!last.correct || score < targetScore) {
        const gap = interval(item.history);
        if (gap !== null) date = shift(last.day, gap);
      }
      if (!date) continue;
      if (date > today) {
        if (date < examDate && (!nextDate || date < nextDate)) nextDate = date;
      } else if (!done) {
        due.push({
          id: item.id,
          required,
          gain: item.card ? reviewGain(item.card, now, target) : 0,
        });
      }
    }
    // 先扣除全部必练题的预计收益，再按收益出题，避免低收益必练题挤到队首。
    let deficit = ((targetScore - score) * items.length) / 100;
    for (const item of due) {
      if (item.required) deficit -= item.gain;
    }
    due.sort((a, b) => b.gain - a.gain);
    const start = queue.length;
    for (const item of due) {
      if (!item.required) {
        if (deficit <= 0 || !item.gain) continue;
        deficit -= item.gain;
      }
      queue.push({ id: item.id, bankId: id });
    }
    let phase = "review";
    if (today > finalDate) phase = "makeup";
    else if (today === finalDate) phase = "final";
    else if (
      items.some(({ history }) => !history.length || history[0].day === today)
    )
      phase = "first";
    return [
      {
        id,
        score: items.some((item) => item.card) ? Math.round(score) : null,
        targetDate: examDate,
        completed,
        remaining: queue.length - start,
        nextDate,
        finalDate,
        phase,
      },
    ];
  });
  return [
    {
      day: today,
      queue,
      completed: active.reduce((n, p) => n + p.completed, 0),
      projects: active,
    },
  ];
}
