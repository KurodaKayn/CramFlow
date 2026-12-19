import { create } from "zustand";
import type { Messages } from "@cramflow/shared";

export type AssistantSession = {
  id: string;
  title: string;
  questionId?: string;
  modelId?: string;
  messages: (Messages[number] & { sources?: string[] })[];
  createdAt: number;
  updatedAt: number;
};

type SessionPatch = {
  title?: string;
  questionId?: string | undefined;
  modelId?: string;
  messages?: AssistantSession["messages"];
};

type AssistantState = {
  owner: string;
  sessions: AssistantSession[];
  activeId: string | null;
  load: (owner: string) => void;
  create: (input?: {
    questionId?: string;
    title?: string;
    modelId?: string;
  }) => string;
  ensure: () => string;
  select: (id: string) => void;
  update: (id: string, patch: SessionPatch) => void;
  remove: (id: string) => void;
};

const sessionsKey = (owner: string) => `assistant:sessions:${owner}`;
const activeKey = (owner: string) => `assistant:active:${owner}`;

function sortSessions(sessions: AssistantSession[]) {
  return [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);
}

function readSessions(owner: string): AssistantSession[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(sessionsKey(owner)) ?? "[]",
    );
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is AssistantSession =>
          !!item &&
          typeof item === "object" &&
          typeof (item as AssistantSession).id === "string" &&
          Array.isArray((item as AssistantSession).messages),
      )
      .map((item) => ({
        ...item,
        title: typeof item.title === "string" ? item.title : "",
        createdAt: item.createdAt ?? Date.now(),
        updatedAt: item.updatedAt ?? Date.now(),
      }));
  } catch {
    return [];
  }
}

function persist(
  owner: string,
  sessions: AssistantSession[],
  activeId: string | null,
) {
  if (!owner) return;
  localStorage.setItem(sessionsKey(owner), JSON.stringify(sessions));
  if (activeId) localStorage.setItem(activeKey(owner), activeId);
  else localStorage.removeItem(activeKey(owner));
}

export const useAssistantStore = create<AssistantState>((set, get) => ({
  owner: "",
  sessions: [],
  activeId: null,
  load: (owner) => {
    if (!owner) {
      set({ owner: "", sessions: [], activeId: null });
      return;
    }
    if (get().owner === owner) return;
    const sessions = sortSessions(readSessions(owner));
    const saved = localStorage.getItem(activeKey(owner));
    const activeId = sessions.some((session) => session.id === saved)
      ? saved!
      : (sessions[0]?.id ?? null);
    set({ owner, sessions, activeId });
  },
  create: (input) => {
    const { owner, sessions } = get();
    const now = Date.now();
    const session: AssistantSession = {
      id: crypto.randomUUID(),
      title: input?.title ?? "",
      questionId: input?.questionId,
      modelId: input?.modelId,
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [session, ...sessions];
    persist(owner, next, session.id);
    set({ sessions: next, activeId: session.id });
    return session.id;
  },
  ensure: () => {
    const { sessions, activeId, create, select } = get();
    if (sessions.length && activeId) return activeId;
    if (sessions.length) {
      select(sessions[0].id);
      return sessions[0].id;
    }
    return create();
  },
  select: (id) => {
    const { owner, sessions } = get();
    if (!sessions.some((session) => session.id === id)) return;
    persist(owner, sessions, id);
    set({ activeId: id });
  },
  update: (id, patch) => {
    const { owner, sessions, activeId } = get();
    const next = sortSessions(
      sessions.map((session) =>
        session.id === id
          ? {
              ...session,
              ...patch,
              updatedAt: patch.messages ? Date.now() : session.updatedAt,
            }
          : session,
      ),
    );
    persist(owner, next, activeId);
    set({ sessions: next });
  },
  remove: (id) => {
    const { owner, sessions, activeId } = get();
    const next = sessions.filter((session) => session.id !== id);
    const nextActive = activeId === id ? (next[0]?.id ?? null) : activeId;
    persist(owner, next, nextActive);
    set({ sessions: next, activeId: nextActive });
  },
}));
