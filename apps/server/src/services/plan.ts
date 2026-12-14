import {
  memoryCard,
  retention,
  reviewGain,
  type MemoryReview,
} from "@cramflow/shared";
import type { Practice } from "../types/practice";
import { InputError } from "./workspace";

// 计划里的“天”按客户端时区切日：offset 为东区分钟数，默认 0（UTC）。
export function dayKey(at: Date, offset = 0) {
  return new Date(at.getTime() + offset * 60_000).toISOString().slice(0, 10);
}

function after(now: Date, days: number) {
  const next = new Date(now);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export interface PlanOptions {
  minutes?: number;
  moves?: Record<string, string>;
  days?: number;
  offset?: number;
  now?: Date;
}

// 服务端复刻原前端的 plan()：按 FSRS 收益与目标分权重排出每日队列，
// 并在多日模拟里把已选中的题当成“当天复习过”继续推演。
export function planDays(
  questions: { id: string; bankId: string }[],
  projects: { id: string; examDate?: unknown; targetScore?: unknown }[],
  sessions: Practice[],
  options: PlanOptions = {},
) {
  const now = options.now ?? new Date();
  const minutes = options.minutes ?? 45;
  const moves = options.moves ?? {};
  const days = options.days ?? 1;
  const offset = options.offset ?? 0;
  const histories = new Map<string, MemoryReview[]>();
  const done = new Set<string>();
  const today = dayKey(now, offset);
  for (const session of sessions) {
    for (const [id, result] of Object.entries(session.results)) {
      const at = new Date(result.at);
      if (Number.isNaN(at.getTime()) || at > now) continue;
      const history = histories.get(id) ?? [];
      history.push({ at: result.at, rating: result.rating as 1 | 2 | 3 | 4 });
      histories.set(id, history);
      if (dayKey(at, offset) === today) done.add(id);
    }
  }
  const items = questions.map(({ id, bankId }) => ({
    id,
    bankId,
    card: memoryCard(histories.get(id) ?? []),
  }));
  const groups = projects.map((project) => ({
    id: project.id,
    examDate:
      typeof project.examDate === "string" ? project.examDate : undefined,
    targetScore:
      typeof project.targetScore === "number" ? project.targetScore : 0,
    items: items.filter((item) => item.bankId === project.id),
  }));
  const capacity = Math.floor(minutes / 1.5);
  return Array.from({ length: days }, (_, index) => {
    const at = after(now, index);
    const day = dayKey(at, offset);
    const completed = items.filter((item) => !index && done.has(item.id));
    const daily = groups.map((group) => {
      const target =
        group.examDate && group.examDate >= day
          ? // 考试日结束时刻按客户端时区回推，避免加回偏移后跳到次日
            new Date(
              Date.parse(`${group.examDate}T23:59:59.999Z`) - offset * 60_000,
            )
          : after(at, 7);
      const score =
        (group.items.reduce(
          (sum, item) => sum + retention(item.card, target),
          0,
        ) *
          100) /
        (group.items.length || 1);
      const weight = 1 + Math.max(0, group.targetScore - score) / 100;
      const candidates = group.items
        .filter(
          (item) =>
            (index || !done.has(item.id)) &&
            (!moves[item.id] || moves[item.id] <= day),
        )
        .map((item) => {
          const gain = item.card
            ? reviewGain(item.card, at, target)
            : retention(
                memoryCard([{ at: at.toISOString(), rating: 3 }]),
                target,
              );
          const pulledForward =
            moves[item.id] &&
            !histories
              .get(item.id)
              ?.some(
                (review) =>
                  dayKey(new Date(review.at), offset) >= moves[item.id],
              );
          return {
            id: item.id,
            bankId: item.bankId,
            isNew: !item.card,
            gain,
            priority: (pulledForward ? 10 : 0) + gain * weight,
          };
        });
      return {
        id: group.id,
        score: Math.round(score),
        targetDate: dayKey(target, offset),
        completed: completed.filter((item) => item.bankId === group.id).length,
        candidates,
      };
    });
    const queue = daily
      .flatMap((project) => project.candidates)
      .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
      .slice(0, Math.max(0, capacity - completed.length));
    const selected = new Set(queue.map((item) => item.id));
    // 多日模拟：今天的队列视为已按“记得”复习，供后一天推演
    if (index < days - 1)
      for (const item of items)
        if (selected.has(item.id)) {
          const history = histories.get(item.id) ?? [];
          history.push({ at: at.toISOString(), rating: 3 });
          histories.set(item.id, history);
          item.card = memoryCard(history);
        }
    return {
      day,
      queue,
      completed: completed.length,
      projects: daily.map(
        ({ id, score, completed: doneCount, candidates, targetDate }) => ({
          targetDate,
          id,
          score,
          completed: doneCount,
          remaining: candidates.filter((candidate) =>
            selected.has(candidate.id),
          ).length,
        }),
      ),
    };
  });
}

export interface PlanRequest {
  days: number;
  minutes: number;
  moves: Record<string, string>;
  offset: number;
}

// 只接受有限范围内的参数，避免前端传入 1e9 天或负数分钟把服务端拖死
export function planRequest(input: unknown): PlanRequest {
  if (input !== undefined && input !== null && typeof input !== "object")
    throw new InputError("error.plan_invalid");
  const value = (input ?? {}) as Record<string, unknown>;
  const days = value.days ?? 1;
  const minutes = value.minutes ?? 45;
  const moves = value.moves ?? {};
  const offset = value.offset ?? 0;
  if (!Number.isInteger(days) || (days as number) < 1 || (days as number) > 90)
    throw new InputError("error.plan_invalid");
  if (
    !Number.isInteger(minutes) ||
    (minutes as number) < 1 ||
    (minutes as number) > 600
  )
    throw new InputError("error.plan_invalid");
  if (!Number.isInteger(offset) || Math.abs(offset as number) > 840)
    throw new InputError("error.plan_invalid");
  if (!moves || typeof moves !== "object" || Array.isArray(moves))
    throw new InputError("error.plan_invalid");
  const entries = Object.entries(moves as Record<string, unknown>);
  if (entries.length > 5000) throw new InputError("error.plan_invalid");
  for (const [, date] of entries)
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      throw new InputError("error.plan_invalid");
  return {
    days: days as number,
    minutes: minutes as number,
    moves: moves as Record<string, string>,
    offset: offset as number,
  };
}
