import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  activityQuery,
  preferencesQuery,
  projectsQuery,
  questionsQuery,
} from "@/lib/queries";
import { useAppStore } from "@/model/store";

export function useProjects() {
  const owner = useAppStore((state) => state.owner);
  return useQuery(projectsQuery(owner));
}

export function useActivity() {
  const owner = useAppStore((state) => state.owner);
  return useQuery(activityQuery(owner));
}

export function usePreferences() {
  const owner = useAppStore((state) => state.owner);
  return useQuery(preferencesQuery(owner));
}

export function useQuestions(bankId?: string) {
  const owner = useAppStore((state) => state.owner);
  const query = useQuery(questionsQuery(owner));
  const data = useMemo(
    () =>
      bankId
        ? query.data?.filter((question) => question.bankId === bankId)
        : query.data,
    [query.data, bankId],
  );
  return { ...query, data };
}
