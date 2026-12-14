import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import type { Bank, PlanDay, Question } from "@/model/mock-data";
import { api } from "@/lib/api";
import { applyLanguage, currentLanguage, type Language } from "@/lib/i18n";
import { localDb, queueSignature, type PendingMutation } from "@/lib/local-db";
import { planQuery } from "@/lib/queries";
import { queryClient } from "@/lib/query-client";
import { syncQueue } from "@/lib/sync";
import type { Activity } from "./planning";

// 计划在服务端按全量作答历史推演，前端只传本地偏好（时长、手动排期）
export function usePlan(days = 1) {
  const owner = useAppStore((state) => state.owner);
  const dailyMinutes = useAppStore((state) => state.dailyMinutes);
  const moves = useAppStore((state) => state.moves);
  return useQuery(planQuery(owner, days, dailyMinutes, moves));
}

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
  loadQuestions: () => Promise<void>;
  refresh: () => Promise<void>;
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

function requireOwner(owner: string) {
  if (!owner) throw new Error("尚未登录");
  return owner;
}

function initialTheme(): ThemeMode {
  // owner 为空（未登录）时，读全局主题或跟随系统
  const global = localStorage.getItem("theme") as ThemeMode | null;
  if (global === "light" || global === "dark") return global;
  return "system";
}

function localPreferences(owner: string) {
  const savedTheme = owner
    ? (localStorage.getItem(`theme:${owner}`) as ThemeMode) || null
    : null;
  return {
    practice: {
      shuffleQuestions: true,
      shuffleOptions: true,
      autoNext: false,
      ...JSON.parse(localStorage.getItem(`practice:${owner}`) ?? "{}"),
    },
    theme: savedTheme ?? initialTheme(),
    fontScale: Number(localStorage.getItem(`font:${owner}`)) || 100,
    reduceMotion: localStorage.getItem(`motion:${owner}`) === "true",
    moves: JSON.parse(localStorage.getItem(`moves:${owner}`) ?? "{}"),
    dailyMinutes: Number(localStorage.getItem(`minutes:${owner}`)) || 45,
  };
}

// 队列每发生一次入队或成功上传就自增，用来判断“取数期间本地是否又改过”
let mutationEpoch = 0;

type EntityOp = PendingMutation["op"];

function mergeEntities<T extends { id: string }>(
  server: T[],
  local: T[],
  ops: Map<string, EntityOp>,
): T[] {
  const localById = new Map(local.map((item) => [item.id, item]));
  const merged = server.flatMap((item) => {
    const op = ops.get(item.id);
    if (op === "delete") return [];
    if (op) return [localById.get(item.id) ?? item];
    return [item];
  });
  const remoteIds = new Set(server.map((item) => item.id));
  for (const item of local)
    if (ops.get(item.id) === "create" && !remoteIds.has(item.id))
      merged.push(item);
  return merged;
}

// 服务端拉取成功后写回本地快照，下次启动即可直接渲染
async function refreshFromServer(
  owner: string,
  throwOnError: boolean,
  options: { questions?: boolean } = {},
) {
  const epoch = mutationEpoch;
  try {
    const [activity, banks, preferences] = await Promise.all([
      api<Activity[]>("/activity"),
      api<Bank[]>("/projects"),
      api<{ wrongThreshold: number }>("/preferences"),
    ]);
    // 题目按需加载：没有显式请求就不拉全量，沿用本地已缓存的部分
    const questions = options.questions
      ? await api<Question[]>("/questions")
      : undefined;
    // 活动记录从不入队，无论队列状态如何都应该更新
    await localDb.replaceActivity(owner, activity);
    if (epoch !== mutationEpoch) {
      // 取数期间用户又改了数据，这一轮的服务端结果可能已经过期
      useAppStore.setState({ activity });
      return;
    }
    const pending = await localDb.pendingMutations(owner);
    const bankOps = new Map<string, EntityOp>();
    const questionOps = new Map<string, EntityOp>();
    let thresholdPending = false;
    for (const mutation of pending) {
      if (mutation.entity === "bank")
        bankOps.set(mutation.entityId, mutation.op);
      else if (mutation.entity === "question")
        questionOps.set(mutation.entityId, mutation.op);
      else thresholdPending = true;
    }
    const local = useAppStore.getState();
    const merged = {
      banks: mergeEntities(banks, local.banks, bankOps),
      questions: questions
        ? mergeEntities(questions, local.questions, questionOps)
        : local.questions,
      activity,
      wrongThreshold: thresholdPending
        ? local.wrongThreshold
        : preferences.wrongThreshold,
    };
    const written = await localDb.writeIfQueueUnchanged(
      owner,
      merged,
      queueSignature(pending),
    );
    // 事务内发现队列在取数后又变了，放弃本轮写入
    if (!written) return;
    useAppStore.setState(merged);
    // 作答历史或题目变了，服务端计划需要重新推演
    void queryClient.invalidateQueries({ queryKey: ["plan"] });
  } catch (error) {
    if (throwOnError) throw error;
  }
}

async function flushPending(owner: string) {
  const result = await syncQueue.flush(owner);
  if (result.synced) {
    mutationEpoch += 1;
    // 服务端已接受改动，重新拉一次派生统计（题量、掌握度、预计分等）
    void refreshFromServer(owner, false);
  }
  useAppStore.setState({ pendingSync: await localDb.pendingCount(owner) });
}

async function queueChange(
  owner: string,
  entity: "bank" | "question" | "preference",
  entityId: string,
  op: "create" | "update" | "delete",
  payload: Record<string, unknown>,
) {
  mutationEpoch += 1;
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
  theme: initialTheme(),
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
  // 题目只在需要内容的页面（今日练习、题目管理、规划等）按需拉取
  loadQuestions: async () => {
    const owner = requireOwner(useAppStore.getState().owner);
    const server = await api<Question[]>("/questions");
    const pending = await localDb.pendingMutations(owner);
    const ops = new Map<string, EntityOp>(
      pending
        .filter((mutation) => mutation.entity === "question")
        .map((mutation) => [mutation.entityId, mutation.op]),
    );
    const merged = mergeEntities(server, useAppStore.getState().questions, ops);
    await localDb.replaceQuestions(owner, merged);
    useAppStore.setState({ questions: merged });
  },
  // 练习结算后需要等服务端把新的作答写进 activity，再做页面级刷新
  refresh: async () => {
    const owner = requireOwner(useAppStore.getState().owner);
    await refreshFromServer(owner, true);
  },
  language: currentLanguage(),
  fontScale: 100,
  reduceMotion: false,
  wrongThreshold: 2,
  dailyMinutes: 45,
  targetScore: 88,
  addBank: async (input) => {
    const bank = await api<Bank>("/projects", "POST", input);
    const owner = requireOwner(useAppStore.getState().owner);
    set((state) => ({ banks: [...state.banks, bank] }));
    await localDb.putBank(owner, bank);
  },
  updateBank: async (id, patch) => {
    const state = useAppStore.getState();
    const owner = requireOwner(state.owner);
    const old = state.banks.find((bank) => bank.id === id);
    if (!old) throw new Error("项目不存在");
    const next = { ...old, ...patch };
    set({ banks: state.banks.map((bank) => (bank.id === id ? next : bank)) });
    await localDb.putBank(owner, next);
    await queueChange(owner, "bank", id, "update", next);
  },
  deleteBank: async (id) => {
    const state = useAppStore.getState();
    const owner = requireOwner(state.owner);
    set({
      banks: state.banks.filter((bank) => bank.id !== id),
      questions: state.questions.filter((q) => q.bankId !== id),
    });
    await localDb.removeBank(owner, id);
    await queueChange(owner, "bank", id, "delete", {});
  },
  addQuestion: async (question) => {
    const owner = requireOwner(useAppStore.getState().owner);
    const result = await api<{ imported: number }>(
      `/projects/${question.bankId}/questions`,
      "POST",
      [question],
    );
    if (!result.imported) throw new Error("项目内已有完全相同的题目");
    // 服务端已确认写入，直接取最新列表，不能被旧快照或队列守卫挡回去
    await refreshFromServer(owner, true, { questions: true });
  },
  updateQuestion: async (id, patch) => {
    const state = useAppStore.getState();
    const owner = requireOwner(state.owner);
    const old = state.questions.find((q) => q.id === id);
    if (!old) throw new Error("题目不存在");
    const next = { ...old, ...patch };
    set({
      questions: state.questions.map((q) => (q.id === id ? next : q)),
    });
    await localDb.putQuestion(owner, next);
    await queueChange(owner, "question", id, "update", next);
  },
  deleteQuestion: async (id) => {
    const state = useAppStore.getState();
    const owner = requireOwner(state.owner);
    set({ questions: state.questions.filter((q) => q.id !== id) });
    await localDb.removeQuestion(owner, id);
    await queueChange(owner, "question", id, "delete", {});
  },
  importQuestions: async (questions) => {
    const owner = requireOwner(useAppStore.getState().owner);
    const result = await api<{ imported: number; skipped: number }>(
      `/projects/${questions[0].bankId}/questions`,
      "POST",
      questions,
    );
    await refreshFromServer(owner, true, { questions: true });
    return result;
  },
  setPlanDays: (planDays) => set({ planDays }),
  setTheme: (theme) => {
    const owner = useAppStore.getState().owner;
    if (owner) {
      localStorage.setItem(`theme:${owner}`, theme);
    } else {
      localStorage.setItem("theme", theme);
    }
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
    const owner = requireOwner(state.owner);
    set({ wrongThreshold });
    await localDb.setWrongThreshold(owner, wrongThreshold);
    await queueChange(owner, "preference", "wrongThreshold", "update", {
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
