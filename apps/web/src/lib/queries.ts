import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Bank, Question } from "@/model/mock-data";
import type { Activity } from "@/model/planning";

const MINUTE = 60_000;

export const queryKeys = {
  projects: (owner: string) => ["projects", owner] as const,
  questions: (owner: string) => ["questions", owner] as const,
  activity: (owner: string) => ["activity", owner] as const,
  preferences: (owner: string) => ["preferences", owner] as const,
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
