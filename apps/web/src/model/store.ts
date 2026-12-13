import { useMemo, useState, useEffect } from "react";
import { plan, type Activity, dateKey } from "./planning";
export function usePlan(days = 1) {
  const { banks, questions, activity, dailyMinutes, moves } = useAppStore();
  const [day, setDay] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      if (dateKey(now) !== dateKey(day)) setDay(now);
    }, 30000);
    return () => clearInterval(timer);
  }, [day]);
  return useMemo(
    () =>
      plan(
        banks,
        questions,
        activity,
        dailyMinutes,
        moves,
        days,
        new Date(
          activity.reduce(
            (t, r) => Math.max(t, Date.parse(r.at)),
            day.getTime(),
          ),
        ),
      ),
    [banks, questions, activity, dailyMinutes, moves, days, day],
  );
}
import { create } from "zustand";
import { type Bank, type PlanDay, type Question } from "@/model/mock-data";

import { api } from "@/lib/api";
import { applyLanguage, currentLanguage, type Language } from "@/lib/i18n";

export type ThemeMode = "light" | "dark" | "system";

interface AppState {
  banks: Bank[];
  questions: Question[];
  planDays: PlanDay[];
  practice: {
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    autoNext: boolean;
  };
  configure: (change: Partial<AppState["practice"]>) => void;
  theme: ThemeMode;
  language: Language;
  fontScale: number;
  reduceMotion: boolean;
  wrongThreshold: number;
  dailyMinutes: number;
  targetScore: number;
  owner: string;
  activity: Activity[];
  moves: Record<string, string>;
  move: (moves: Record<string, string>) => void;
  loadProjects: (owner?: string) => Promise<void>;
  addBank: (bank: Bank) => Promise<void>;
  updateBank: (id: string, patch: Partial<Bank>) => Promise<void>;
  deleteBank: (id: string) => Promise<void>;
  addQuestion: (question: Question) => Promise<void>;
  updateQuestion: (id: string, patch: Partial<Question>) => Promise<void>;
  deleteQuestion: (id: string) => Promise<void>;
  importQuestions: (
    questions: Question[],
  ) => Promise<{ imported: number; skipped: number }>;
  setPlanDays: (days: PlanDay[]) => void;
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (language: Language) => void;
  setFontScale: (scale: number) => void;
  setReduceMotion: (reduce: boolean) => void;
  setWrongThreshold: (threshold: number) => Promise<void>;
  setDailyMinutes: (minutes: number) => void;
  setTargetScore: (score: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  banks: [],
  questions: [],
  planDays: [],
  practice: { shuffleQuestions: true, shuffleOptions: true, autoNext: false },
  configure: (change) =>
    set((state) => {
      const practice = { ...state.practice, ...change };
      localStorage.setItem(`practice:${state.owner}`, JSON.stringify(practice));
      return { practice };
    }),
  owner: "",
  activity: [],
  moves: {},
  move: (moves) => {
    localStorage.setItem(
      `moves:${useAppStore.getState().owner}`,
      JSON.stringify(moves),
    );
    set({ moves });
  },
  loadProjects: async (owner = useAppStore.getState().owner) => {
    const [activity, banks, questions, preferences] = await Promise.all([
      api<Activity[]>("/activity"),
      api<Bank[]>("/projects"),
      api<Question[]>("/questions"),
      api<{ wrongThreshold: number }>("/preferences"),
    ]);
    set({
      owner,
      practice: {
        shuffleQuestions: true,
        shuffleOptions: true,
        autoNext: false,
        ...JSON.parse(localStorage.getItem(`practice:${owner}`) ?? "{}"),
      },
      theme: (localStorage.getItem(`theme:${owner}`) as ThemeMode) || "light",
      fontScale: Number(localStorage.getItem(`font:${owner}`)) || 100,
      reduceMotion: localStorage.getItem(`motion:${owner}`) === "true",
      activity,
      moves: JSON.parse(localStorage.getItem(`moves:${owner}`) ?? "{}"),
      dailyMinutes: Number(localStorage.getItem(`minutes:${owner}`)) || 45,
      banks,
      questions,
      wrongThreshold: preferences.wrongThreshold,
      planDays: [],
    });
  },
  theme: "light",
  language: currentLanguage(),
  fontScale: 100,
  reduceMotion: false,
  wrongThreshold: 2,
  dailyMinutes: 45,
  targetScore: 88,
  addBank: async (input) => {
    const bank = await api<Bank>("/projects", "POST", input);
    set((state) => ({ banks: [...state.banks, bank] }));
  },
  updateBank: async (id, patch) => {
    await api<Bank>(`/projects/${id}`, "PATCH", patch);
    await useAppStore.getState().loadProjects();
  },
  deleteBank: async (id) => {
    await api(`/projects/${id}`, "DELETE", {});
    set((state) => ({
      banks: state.banks.filter((bank) => bank.id !== id),
      questions: state.questions.filter((q) => q.bankId !== id),
    }));
  },
  addQuestion: async (question) => {
    const result = await api<{ imported: number }>(
      `/projects/${question.bankId}/questions`,
      "POST",
      [question],
    );
    if (!result.imported) throw new Error("项目内已有完全相同的题目");
    await useAppStore.getState().loadProjects();
  },
  updateQuestion: async (id, patch) => {
    const old = useAppStore.getState().questions.find((q) => q.id === id)!;
    await api(`/questions/${id}`, "PATCH", { ...old, ...patch });
    await useAppStore.getState().loadProjects();
  },
  deleteQuestion: async (id) => {
    await api(`/questions/${id}`, "DELETE", {});
    await useAppStore.getState().loadProjects();
  },
  importQuestions: async (questions) => {
    const result = await api<{ imported: number; skipped: number }>(
      `/projects/${questions[0].bankId}/questions`,
      "POST",
      questions,
    );
    await useAppStore.getState().loadProjects();
    return result;
  },
  setPlanDays: (planDays) => set({ planDays }),
  setTheme: (theme) => {
    localStorage.setItem(`theme:${useAppStore.getState().owner}`, theme);
    set({ theme });
  },
  setLanguage: (language) => {
    applyLanguage(language);
    set({ language });
  },
  setFontScale: (fontScale) => {
    localStorage.setItem(
      `font:${useAppStore.getState().owner}`,
      String(fontScale),
    );
    set({ fontScale });
  },
  setReduceMotion: (reduceMotion) => {
    localStorage.setItem(
      `motion:${useAppStore.getState().owner}`,
      String(reduceMotion),
    );
    set({ reduceMotion });
  },
  setWrongThreshold: async (wrongThreshold) => {
    await api("/preferences", "PATCH", { wrongThreshold });
    await useAppStore.getState().loadProjects();
  },
  setDailyMinutes: (dailyMinutes) => {
    localStorage.setItem(
      `minutes:${useAppStore.getState().owner}`,
      String(dailyMinutes),
    );
    set({ dailyMinutes });
  },
  setTargetScore: (targetScore) => set({ targetScore }),
}));
