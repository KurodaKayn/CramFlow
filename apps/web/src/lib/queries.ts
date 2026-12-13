import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Bank, Question } from "@/model/mock-data";
import type { Activity } from "@/model/planning";

const MINUTE = 60_000;

export interface PlanItem {
  id: string;
  bankId: string;
  isNew: boolean;
  gain: number;
  priority: number;
}

export interface PlanProject {
  id: string;
  score: number;
  targetDate: string;
  completed: number;
  remaining: number;
}

export interface PlanDay {
  day: string;
  queue: PlanItem[];
  completed: number;
  projects: PlanProject[];
}

export const queryKeys = {
  projects: (owner: string) => ["projects", owner] as const,
  questions: (owner: string) => ["questions", owner] as const,
  activity: (owner: string) => ["activity", owner] as const,
  preferences: (owner: string) => ["preferences", owner] as const,
  plan: (owner: string, days: number, minutes: number, moves: unknown) =>
    ["plan", owner, days, minutes, moves] as const,
};

export function projectsQuery(owner: string) {
  return queryOptions({
    queryKey: queryKeys.projects(owner),
    queryFn: () => api<Bank[]>("/projects"),
    staleTime: 5 * MINUTE,
    enabled: Boolean(owner),
  });
}

export function questionsQuery(owner: string) {
  return queryOptions({
    queryKey: queryKeys.questions(owner),
    queryFn: () => api<Question[]>("/questions"),
    staleTime: 10 * MINUTE,
    enabled: Boolean(owner),
  });
}

export function activityQuery(owner: string) {
  return queryOptions({
    queryKey: queryKeys.activity(owner),
    queryFn: () => api<Activity[]>("/activity"),
    staleTime: MINUTE,
    enabled: Boolean(owner),
  });
}

export function preferencesQuery(owner: string) {
  return queryOptions({
    queryKey: queryKeys.preferences(owner),
    queryFn: () => api<{ wrongThreshold: number }>("/preferences"),
    staleTime: 30 * MINUTE,
    enabled: Boolean(owner),
  });
}

// 计划由服务端按全量作答历史推演，前端只负责带上本地偏好（时长、手动排期）
export function planQuery(
  owner: string,
  days: number,
  minutes: number,
  moves: Record<string, string>,
) {
  return queryOptions({
    queryKey: queryKeys.plan(owner, days, minutes, moves),
    // 服务端按这个偏移切日，保证“今天”和用户本地日期一致
    queryFn: () =>
      api<PlanDay[]>("/plan", "POST", {
        days,
        minutes,
        moves,
        offset: -new Date().getTimezoneOffset(),
      }),
    staleTime: MINUTE,
    enabled: Boolean(owner),
    placeholderData: keepPreviousData,
  });
}
