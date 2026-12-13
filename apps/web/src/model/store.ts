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
import { localDb } from "@/lib/local-db";
import { syncQueue } from "@/lib/sync";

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
  pendingSync: number;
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

function localPreferences(owner: string) {
  return {
    practice: {
      shuffleQuestions: true,
      shuffleOptions: true,
      autoNext: false,
      ...JSON.parse(localStorage.getItem(`practice:${owner}`) ?? "{}"),
    },
    theme: (localStorage.getItem(`theme:${owner}`) as ThemeMode) || "light",
    fontScale: Number(localStorage.getItem(`font:${owner}`)) || 100,
    reduceMotion: localStorage.getItem(`motion:${owner}`) === "true",
    moves: JSON.parse(localStorage.getItem(`moves:${owner}`) ?? "{}"),
    dailyMinutes: Number(localStorage.getItem(`minutes:${owner}`)) || 45,
  };
}

// 服务端拉取成功后写回本地快照，下次启动即可直接渲染
async function refreshFromServer(owner: string, throwOnError: boolean) {
  try {
    const [activity, banks, questions, preferences] = await Promise.all([
      api<Activity[]>("/activity"),
      api<Bank[]>("/projects"),
      api<Question[]>("/questions"),
      api<{ wrongThreshold: number }>("/preferences"),
    ]);
    // 有未同步的本地修改时，服务端数据可能是旧的，先不覆盖
    if ((await localDb.pendingCount(owner)) > 0) return;
    await localDb.write(owner, {
      banks,
      questions,
      activity,
      wrongThreshold: preferences.wrongThreshold,
    });
    useAppStore.setState({
      banks,
      questions,
      activity,
      wrongThreshold: preferences.wrongThreshold,
    });
  } catch (error) {
    if (throwOnError) throw error;
  }
}

async function flushPending(owner: string) {
  await syncQueue.flush(owner);
  useAppStore.setState({ pendingSync: await localDb.pendingCount(owner) });
}

async function queueChange(
  owner: string,
  entity: "bank" | "question" | "preference",
  entityId: string,
  op: "create" | "update" | "delete",
  payload: Record<string, unknown>,
) {
  await syncQueue.enqueue({
    owner,
    entity,
    entityId,
    op,
    payload,
    createdAt: Date.now(),
    retryCount: 0,
  });
  useAppStore.setState({ pendingSync: await localDb.pendingCount(owner) });
  void flushPending(owner);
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
  pendingSync: 0,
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
    const snapshot = await localDb.read(owner);
    set({ ...localPreferences(owner), owner, planDays: [] });
    if (!snapshot) {
      // 没有本地快照时才等待网络，保证首次启动仍能拿到数据
      await refreshFromServer(owner, true);
      void flushPending(owner);
      return;
    }
    set({
      banks: snapshot.banks,
      questions: snapshot.questions,
      activity: snapshot.activity,
      wrongThreshold: snapshot.wrongThreshold,
    });
    void refreshFromServer(owner, false);
    void flushPending(owner);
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
    const owner = useAppStore.getState().owner;
    set((state) => ({ banks: [...state.banks, bank] }));
    await localDb.putBank(owner, bank);
  },
  updateBank: async (id, patch) => {
    const state = useAppStore.getState();
    const old = state.banks.find((bank) => bank.id === id);
    if (!old) return;
    const next = { ...old, ...patch };
    set({ banks: state.banks.map((bank) => (bank.id === id ? next : bank)) });
    await localDb.putBank(state.owner, next);
    await queueChange(state.owner, "bank", id, "update", next);
  },
  deleteBank: async (id) => {
    const state = useAppStore.getState();
    set({
      banks: state.banks.filter((bank) => bank.id !== id),
      questions: state.questions.filter((q) => q.bankId !== id),
    });
    await localDb.removeBank(state.owner, id);
    await queueChange(state.owner, "bank", id, "delete", {});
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
    const state = useAppStore.getState();
    const old = state.questions.find((q) => q.id === id);
    if (!old) return;
    const next = { ...old, ...patch };
    set({
      questions: state.questions.map((q) => (q.id === id ? next : q)),
    });
    await localDb.putQuestion(state.owner, next);
    await queueChange(state.owner, "question", id, "update", next);
  },
  deleteQuestion: async (id) => {
    const state = useAppStore.getState();
    set({ questions: state.questions.filter((q) => q.id !== id) });
    await localDb.removeQuestion(state.owner, id);
    await queueChange(state.owner, "question", id, "delete", {});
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
    const state = useAppStore.getState();
    set({ wrongThreshold });
    await localDb.setWrongThreshold(state.owner, wrongThreshold);
    await queueChange(state.owner, "preference", "wrongThreshold", "update", {
      wrongThreshold,
    });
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
