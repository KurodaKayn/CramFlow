import { create } from "zustand";
import { type Bank, type PlanDay, type Question } from "@/model/mock-data";

import { api } from "@/lib/api";

export type ThemeMode = "light" | "dark" | "system";

interface AppState {
  banks: Bank[];
  questions: Question[];
  planDays: PlanDay[];
  theme: ThemeMode;
  fontScale: number;
  reduceMotion: boolean;
  wrongThreshold: number;
  dailyMinutes: number;
  targetScore: number;
  loadProjects: () => Promise<void>;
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
  loadProjects: async () => {
    const [banks, questions, preferences] = await Promise.all([
      api<Bank[]>("/projects"),
      api<Question[]>("/questions"),
      api<{ wrongThreshold: number }>("/preferences"),
    ]);
    set({
      banks,
      questions,
      wrongThreshold: preferences.wrongThreshold,
      planDays: [],
    });
  },
  theme: "light",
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
    const updated = await api<Bank>(`/projects/${id}`, "PATCH", patch);
    set((state) => ({
      banks: state.banks.map((bank) => (bank.id === id ? updated : bank)),
    }));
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
  setTheme: (theme) => set({ theme }),
  setFontScale: (fontScale) => set({ fontScale }),
  setReduceMotion: (reduceMotion) => set({ reduceMotion }),
  setWrongThreshold: async (wrongThreshold) => {
    await api("/preferences", "PATCH", { wrongThreshold });
    await useAppStore.getState().loadProjects();
  },
  setDailyMinutes: (dailyMinutes) => set({ dailyMinutes }),
  setTargetScore: (targetScore) => set({ targetScore }),
}));
