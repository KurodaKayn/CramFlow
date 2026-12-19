import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Bank, Question } from "@/model/mock-data";
import type { Activity } from "@/model/planning";

const MINUTE = 60_000;

export interface PlanItem {
  id: string;
  bankId: string;
}

export interface PlanProject {
  id: string;
  score: number | null;
  targetDate: string;
  nextDate: string | null;
  finalDate: string;
  phase: "first" | "review" | "final" | "makeup";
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
  plan: (owner: string) => ["plan", owner] as const,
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

export function planQuery(owner: string) {
  return queryOptions({
    queryKey: queryKeys.plan(owner),
    queryFn: () =>
      api<PlanDay[]>("/plan", "POST", {
        offset: -new Date().getTimezoneOffset(),
      }),
    staleTime: MINUTE,
    refetchInterval: () => {
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      return midnight.getTime() - Date.now() + 1000;
    },
    refetchOnWindowFocus: "always",
    enabled: Boolean(owner),
  });
}
