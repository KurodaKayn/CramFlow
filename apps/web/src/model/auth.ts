import { create } from "zustand";
import { api } from "@/lib/api";
import { runtime } from "@/lib/runtime";
import { queryClient } from "@/lib/query-client";
import { useAppStore } from "@/model/store";

type User = { id: string; name: string; email: string };
export const useAuthStore = create<{
  user: User | null;
  ready: boolean;
  error: string;
  load: () => Promise<void>;
  login: (mode: string, input: unknown) => Promise<void>;
  startTestAccount: () => Promise<void>;
  logout: () => Promise<void>;
}>((set) => ({
  user: null,
  ready: false,
  error: "",
  load: async () => {
    try {
      const { user } = await api<{ user: User }>("/auth/me");
      await useAppStore.getState().loadProjects(user.id);
      set({ user, ready: true, error: "" });
    } catch (error) {
      set({ user: null, ready: true, error: (error as Error).message });
    }
  },
  login: async (mode, input) => {
    const { user } = await api<{ user: User }>(`/auth/${mode}`, "POST", input);
    await useAppStore.getState().loadProjects(user.id);
    set({ user, ready: true, error: "" });
  },
  startTestAccount: async () => {
    const { user } = await api<{ user: User }>("/auth/guest", "POST", {});
    await useAppStore.getState().loadProjects(user.id);
    set({ user, ready: true, error: "" });
  },
  logout: async () => {
    const owner = useAppStore.getState().owner;
    await api("/auth/logout", "POST", {});
    // 共享设备上不能把上一账号的题目、活动与待同步队列留在本地
    if (owner) await runtime.local.clear(owner);
    useAppStore.setState({
      owner: "",
      banks: [],
      questions: [],
      activity: [],
      pendingSync: 0,
    });
    queryClient.clear();
    set({ user: null, ready: true });
  },
}));
