import { create } from "zustand";
import {
  initialBanks,
  initialPlanDays,
  initialQuestions,
  type Bank,
  type PlanDay,
  type Question,
} from "@/model/mock-data";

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
  addBank: (bank: Bank) => void;
  updateBank: (id: string, patch: Partial<Bank>) => void;
  deleteBank: (id: string) => void;
  addQuestion: (question: Question) => void;
  updateQuestion: (id: string, patch: Partial<Question>) => void;
  deleteQuestion: (id: string) => void;
  importQuestions: (questions: Question[]) => void;
  setPlanDays: (days: PlanDay[]) => void;
  setTheme: (theme: ThemeMode) => void;
  setFontScale: (scale: number) => void;
  setReduceMotion: (reduce: boolean) => void;
  setWrongThreshold: (threshold: number) => void;
  setDailyMinutes: (minutes: number) => void;
  setTargetScore: (score: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  banks: initialBanks,
  questions: initialQuestions,
  planDays: initialPlanDays,
  theme: "light",
  fontScale: 100,
  reduceMotion: false,
  wrongThreshold: 2,
  dailyMinutes: 45,
  targetScore: 88,
  addBank: (bank) => set((state) => ({ banks: [...state.banks, bank] })),
  updateBank: (id, patch) =>
    set((state) => ({
      banks: state.banks.map((bank) =>
        bank.id === id ? { ...bank, ...patch } : bank,
      ),
    })),
  deleteBank: (id) =>
    set((state) => ({
      banks: state.banks.filter((bank) => bank.id !== id),
      questions: state.questions.filter((question) => question.bankId !== id),
    })),
  addQuestion: (question) =>
    set((state) => ({
      questions: [question, ...state.questions],
      banks: state.banks.map((bank) =>
        bank.id === question.bankId
          ? { ...bank, questionCount: bank.questionCount + 1 }
          : bank,
      ),
    })),
  updateQuestion: (id, patch) =>
    set((state) => ({
      questions: state.questions.map((question) =>
        question.id === id ? { ...question, ...patch } : question,
      ),
    })),
  deleteQuestion: (id) =>
    set((state) => {
      const target = state.questions.find((question) => question.id === id);
      return {
        questions: state.questions.filter((question) => question.id !== id),
        banks: state.banks.map((bank) =>
          bank.id === target?.bankId
            ? { ...bank, questionCount: Math.max(0, bank.questionCount - 1) }
            : bank,
        ),
      };
    }),
  importQuestions: (questions) =>
    set((state) => ({
      questions: [...state.questions, ...questions],
      banks: state.banks.map((bank) => ({
        ...bank,
        questionCount:
          bank.questionCount +
          questions.filter((question) => question.bankId === bank.id).length,
      })),
    })),
  setPlanDays: (planDays) => set({ planDays }),
  setTheme: (theme) => set({ theme }),
  setFontScale: (fontScale) => set({ fontScale }),
  setReduceMotion: (reduceMotion) => set({ reduceMotion }),
  setWrongThreshold: (wrongThreshold) => set({ wrongThreshold }),
  setDailyMinutes: (dailyMinutes) => set({ dailyMinutes }),
  setTargetScore: (targetScore) => set({ targetScore }),
}));
