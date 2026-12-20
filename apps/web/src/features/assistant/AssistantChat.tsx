import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Bot, ArrowUp } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { chat, models, type Model } from "@/lib/models";
import { labelFrom } from "@/lib/utils";
import { useAppStore } from "@/model/store";
import { useAssistantStore, type AssistantSession } from "@/model/assistant";
import type { Question } from "@/model/mock-data";
import { resolveOptionPlaceholders } from "@cramflow/shared";

export function AssistantChat() {
  const owner = useAppStore((s) => s.owner);
  return <Workspace key={owner} owner={owner} />;
}

function Workspace({ owner }: { owner: string }) {
  const questions = useAppStore((s) => s.questions);
  const {
    owner: loaded,
    sessions,
    activeId,
    load,
    ensure,
    create,
    select,
  } = useAssistantStore();
  const { chat: chatId, question: questionId } = useSearch({
    from: "/auth/layout/assistant",
  });
  const navigate = useNavigate();
  const session = sessions.find((s) => s.id === (chatId ?? activeId));
  const [configs, setConfigs] = useState<Model[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!owner) return;
    load(owner);
    let cancelled = false;
    void models(owner)
      .then((items) => {
        if (!cancelled) setConfigs(items);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    void useAppStore
      .getState()
      .loadQuestions()
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [owner, load]);
  useEffect(() => {
    if (!owner || loaded !== owner) return;
    if (questionId && !ready) return;
    if (!questionId && chatId && session) {
      if (activeId !== chatId) select(chatId);
      return;
    }
    const question = questions.find((q) => q.id === questionId);
    const id = question
      ? (useAssistantStore
          .getState()
          .sessions.find((s) => s.questionId === question.id)?.id ??
        create({ questionId: question.id, title: question.stem.slice(0, 36) }))
      : ensure();
    void navigate({ to: "/assistant", search: { chat: id }, replace: true });
  }, [
    owner,
    loaded,
    questionId,
    ready,
    chatId,
    session,
    activeId,
    select,
    questions,
    create,
    ensure,
    navigate,
  ]);
  if (
    !owner ||
    owner !== loaded ||
    !session ||
    questionId ||
    (session.questionId && !ready)
  )
    return <LoadingSpinner size="sm" showLabel />;
  return (
    <Thread
      key={`${owner}:${session.id}`}
      owner={owner}
      session={session}
      configs={configs}
      error={error}
      question={questions.find((q) => q.id === session.questionId)}
    />
  );
}

function Thread({
  owner,
  session,
  configs,
  error,
  question,
}: {
  owner: string;
  session: AssistantSession;
  configs: Model[];
  error: string;
  question?: Question;
}) {
  const { t } = useTranslation();
  const update = useAssistantStore((s) => s.update);
  const model = configs.find((m) => m.id === session.modelId) ?? configs[0];
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const [streaming, setStreaming] = useState("");
  const { messages } = session;
  const visible: AssistantSession["messages"] = streaming
    ? [...messages, { role: "assistant", content: streaming }]
    : messages;
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages, busy, streaming]);
  async function send() {
    const input = text.trim();
    if (!input || !model || busy) return;
    const history = [...messages, { role: "user" as const, content: input }];
    const context = question
      ? JSON.stringify({
          stem: question.stem,
          options: question.options,
          answer: question.answer,
          explanation: resolveOptionPlaceholders(question.explanation),
        })
      : "";
    const request = history
      .slice(-23)
      .map(({ role, content }) => ({ role, content }));
    if (context) request.unshift({ role: "user", content: `${context}\n` });
    setBusy(true);
    setNotice("");
    setText("");
    setStreaming("");
    try {
      update(session.id, {
        messages: history,
        title: session.title || input.slice(0, 36),
      });
      const result = await chat(
        model,
        request,
        async () => {
          await useAppStore.getState().loadQuestions();
          const current = useAppStore.getState();
          if (current.owner !== owner) throw new Error();
          return current.questions;
        },
        (delta) => setStreaming((current) => current + delta),
      );
      const current = useAssistantStore.getState();
      if (
        current.owner === owner &&
        current.sessions.find((s) => s.id === session.id)?.messages === history
      )
        update(session.id, {
          messages: [...history, { role: "assistant", ...result }],
        });
    } catch {
      if (
        useAssistantStore.getState().owner === owner &&
        useAssistantStore.getState().sessions.find((s) => s.id === session.id)
          ?.messages === history
      )
        update(session.id, { messages });
      setNotice(t("assistant.failure"));
      setText(input);
    } finally {
      setStreaming("");
      setBusy(false);
    }
  }
  return (
    <section className="mx-auto flex h-[calc(100svh-5.5rem)] min-h-[360px] w-full max-w-[740px] flex-col pb-3 text-sm md:h-[calc(100svh-6.5rem)] xl:h-[calc(100svh-7.5rem)]">
      {question && (
        <blockquote className="line-clamp-3 border-l-2 pl-3 leading-6 text-muted-foreground">
          {question.stem}
        </blockquote>
      )}
      <div
        ref={scroll}
        role="log"
        className="nice-scrollbar flex-1 space-y-7 overflow-y-auto py-6 pr-2"
      >
        {!visible.length && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <Bot className="size-7 text-muted-foreground" />
            <p className="text-lg font-medium">{t("assistant.empty")}</p>
            <p className="max-w-sm leading-6 text-muted-foreground">
              {t("assistant.hint")}
            </p>
          </div>
        )}
        {visible.map((m, i) =>
          m.role === "user" ? (
            <p
              key={i}
              className="ml-auto w-fit max-w-[86%] rounded-2xl rounded-br-sm bg-muted px-4 py-2.5 leading-6 whitespace-pre-wrap break-words"
            >
              {m.content}
            </p>
          ) : (
            <article
              key={i}
              className="space-y-3 leading-7 break-words [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_ul]:list-disc [&_ul]:pl-5"
            >
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
                disallowedElements={["img"]}
              >
                {m.content}
              </ReactMarkdown>
              {!!m.sources?.length && (
                <details className="text-xs leading-6 text-muted-foreground">
                  <summary className="cursor-pointer">
                    {t("assistant.sources")} · {m.sources.length}
                  </summary>
                  {m.sources.map((stem, n) => (
                    <p key={n}>
                      [{n + 1}] {stem}
                    </p>
                  ))}
                </details>
              )}
            </article>
          ),
        )}
        {busy && !streaming && (
          <p className="text-muted-foreground">{t("assistant.sending")}</p>
        )}
      </div>
      {(notice || error) && (
        <p role="alert" className="mb-2 text-muted-foreground">
          {notice || error}
        </p>
      )}
      <form
        className="rounded-2xl border bg-background p-2 shadow-sm focus-within:border-foreground/25"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Textarea
          value={text}
          disabled={busy}
          maxLength={8000}
          placeholder={t("assistant.placeholder")}
          aria-label={t("assistant.placeholder")}
          className="max-h-44 min-h-16 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <div className="flex items-center justify-between gap-2">
          {model ? (
            <Select
              disabled={busy}
              value={model.id}
              itemToStringLabel={labelFrom(
                configs.map((m) => ({ value: m.id, label: m.model })),
              )}
              onValueChange={(id) => id && update(session.id, { modelId: id })}
            >
              <SelectTrigger
                aria-label={t("assistant.modelAria")}
                size="sm"
                className="max-w-[70%] border-0 text-xs text-muted-foreground shadow-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {configs.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.model} · {m.storage} · {m.id.slice(0, 6)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Link className="px-2 text-xs underline" to="/settings">
              {t("assistant.addModel")}
            </Link>
          )}
          <Button
            size="icon"
            type="submit"
            className="rounded-full"
            disabled={!model || busy || !text.trim()}
            aria-label={t("assistant.send")}
          >
            <ArrowUp />
          </Button>
        </div>
      </form>
    </section>
  );
}
