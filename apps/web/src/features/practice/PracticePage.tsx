import { useEffect } from "react";
import {
  useNavigate,
  useParams,
  useRouter,
  useSearch,
} from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { api } from "@/lib/api";
import { useAppStore } from "@/model/store";
import { PracticeSession, type PracticeData } from "./PracticeSession";
import { types } from "@/features/banks";

type Source = "today" | "practice" | "confusables";
type PracticeSearch = {
  count?: number;
  type?: (typeof types)[number];
  shuffle?: boolean;
  wrongFirst?: boolean;
  shuffleOptions?: boolean;
  mode?: "mistakes" | "confusables";
  question?: number | "done";
};
export function practiceSearch({
  mode,
  count,
  type,
  shuffle,
  wrongFirst,
  shuffleOptions,
  question,
}: Record<string, unknown>): PracticeSearch {
  return {
    count:
      typeof count === "number" && count >= 2 && count <= 20 && count % 2 === 0
        ? count
        : undefined,
    type: types.find((item) => item === type),
    shuffle: typeof shuffle === "boolean" ? shuffle : undefined,
    wrongFirst: typeof wrongFirst === "boolean" ? wrongFirst : undefined,
    shuffleOptions:
      typeof shuffleOptions === "boolean" ? shuffleOptions : undefined,
    mode: mode === "mistakes" || mode === "confusables" ? mode : undefined,
    question:
      question === "done" ||
      (typeof question === "number" &&
        Number.isSafeInteger(question) &&
        question > 0)
        ? question
        : undefined,
  };
}
const routes = {
  today: "/today/$bankId/$sessionId",
  practice: "/banks/$bankId/practice/$sessionId",
  confusables: "/banks/$bankId/confusables/$sessionId",
} as const;
export function position(session: PracticeData) {
  return session.cursor >= session.questions.length
    ? ("done" as const)
    : session.cursor + 1;
}
const sessionKey = (owner: string, id: string) =>
  ["practice", owner, id] as const;
export function useOpenPractice(source: Source) {
  const client = useQueryClient();
  const router = useRouter();
  const origin = router.state.location;
  const owner = useAppStore((s) => s.owner);
  return (session: PracticeData, search: PracticeSearch = {}) => {
    if (
      router.state.location.pathname !== origin.pathname ||
      useAppStore.getState().owner !== owner
    )
      return;
    client.setQueryData(sessionKey(owner, session.id), session);
    return router.navigate({
      to: routes[source],
      params: { bankId: session.bankId, sessionId: session.id },
      search: { ...search, question: position(session) },
    });
  };
}

export function PracticePage({ source }: { source: Source }) {
  const { t } = useTranslation();
  const { bankId, sessionId } = useParams({ strict: false });
  const { question, ...options } = useSearch({ strict: false });
  const navigate = useNavigate();
  const owner = useAppStore((s) => s.owner);
  const name = useAppStore((s) => s.banks.find((b) => b.id === bankId)?.name);
  const client = useQueryClient();
  const key = sessionKey(owner, sessionId!);
  const { data, isPending, error, refetch } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const sessions = await api<PracticeData[]>("/practice");
      return sessions.find((s) => s.id === sessionId) ?? null;
    },
    staleTime: Infinity,
    gcTime: 0,
  });
  const session =
    data &&
    data.bankId === bankId &&
    Boolean(data.planId) === (source === "today")
      ? data
      : null;
  const current = session && position(session);
  const router = useRouter();
  useEffect(
    () =>
      router.subscribe("onBeforeNavigate", async ({ pathChanged }) => {
        const state = useAppStore.getState();
        if (!pathChanged || state.owner !== owner) return;
        try {
          await state.refresh();
        } catch {
          await client.invalidateQueries({ queryKey: ["plan", owner] });
        }
      }),
    [router, owner, client],
  );
  useEffect(() => {
    // 旧链接或提交后立即刷新的地址，以服务端已保存的进度为准。
    if (current && current !== question)
      void navigate({
        to: routes[source],
        params: { bankId: bankId!, sessionId: sessionId! },
        search: (prev: PracticeSearch) => ({ ...prev, question: current }),
        replace: true,
      });
  }, [bankId, sessionId, current, question, source, navigate]);
  function exit() {
    if (source === "today") return navigate({ to: "/today", replace: true });
    if (source === "confusables")
      return navigate({
        to: "/banks/$bankId/confusables",
        params: { bankId: bankId! },
        replace: true,
      });
    return navigate({
      to: "/banks/$bankId/practice",
      params: { bankId: bankId! },
      search: options,
      replace: true,
    });
  }
  if (isPending) return <LoadingSpinner size="sm" showLabel />;
  if (!session)
    return (
      <div role="alert" className="flex items-center gap-2 text-sm">
        {error?.message ?? t("practice.empty")}
        {error && (
          <Button onClick={() => void refetch()}>{t("common.retry")}</Button>
        )}
        <Button variant="ghost" onClick={exit}>
          {t("common.back")}
        </Button>
      </div>
    );
  const title = {
    today: name ?? t("study.today.title"),
    confusables: t("banks.confusables.title"),
    practice: t("banks.practice.sessionTitle", {
      name: name ?? t("banks.practice.defaultBankName"),
    }),
  }[source];
  return (
    <PracticeSession
      key={session.id}
      session={session}
      title={title}
      onExit={exit}
      onChange={(updated) => {
        client.setQueryData(key, updated);
        if (updated.cursor === session.cursor)
          void client.invalidateQueries({
            queryKey: ["plan", owner],
            refetchType: "none",
          });
      }}
    />
  );
}
