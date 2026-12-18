import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Bot, BookmarkPlus, Save, Send, Trash2, X } from "lucide-react";
import {
  conversionPrompt,
  questionSchema,
  type Messages,
} from "@cramflow/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { chat, models, type Model } from "@/lib/models";
import { cn, labelFrom } from "@/lib/utils";
import { useAppStore } from "@/model/store";
import { useAssistantStore, type AssistantSession } from "@/model/assistant";
import type { Question } from "@/model/mock-data";

export function AssistantChat() {
  const questions = useAppStore((state) => state.questions);
  const owner = useAppStore((state) => state.owner);
  const loadQuestions = useAppStore((state) => state.loadQuestions);
  const loadedOwner = useAssistantStore((state) => state.owner);
  const sessions = useAssistantStore((state) => state.sessions);
  const activeId = useAssistantStore((state) => state.activeId);
  const load = useAssistantStore((state) => state.load);
  const create = useAssistantStore((state) => state.create);
  const ensure = useAssistantStore((state) => state.ensure);
  const select = useAssistantStore((state) => state.select);
  const navigate = useNavigate();
  const [configs, setConfigs] = useState<Model[]>([]);
  const [modelError, setModelError] = useState("");

  const [questionsReady, setQuestionsReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    async function loadContext() {
      try {
        await loadQuestions();
        if (!cancelled) setQuestionsReady(true);
      } catch {
        // 无法确认题目是否存在时，保留原链接供恢复连接后重试。
        if (!cancelled) ensure();
      }
    }
    void loadContext();
    return () => {
      cancelled = true;
    };
  }, [loadQuestions, ensure]);

  useEffect(() => {
    if (owner) load(owner);
  }, [owner, load]);

  const ready = !!owner && loadedOwner === owner;
  const { chat, question: questionParam } = useSearch({
    from: "/auth/layout/assistant",
  });
  const session = sessions.find((item) => item.id === (chat ?? activeId));

  useEffect(() => {
    if (!ready || questionParam) return;
    if (session && chat) {
      if (chat !== activeId) select(chat);
      return;
    }
    void navigate({
      to: "/assistant",
      search: { chat: ensure() },
      replace: true,
    });
  }, [ready, questionParam, session, chat, activeId, select, ensure, navigate]);
  useEffect(() => {
    if (!ready || !questionParam) return;
    const question = questions.find((item) => item.id === questionParam);
    if (!question) {
      if (questionsReady)
        void navigate({
          to: "/assistant",
          search: { chat: ensure() },
          replace: true,
        });
      return;
    }
    const existing = useAssistantStore
      .getState()
      .sessions.find((item) => item.questionId === question.id);
    const id =
      existing?.id ??
      create({ questionId: question.id, title: question.stem.slice(0, 36) });
    void navigate({ to: "/assistant", search: { chat: id }, replace: true });
  }, [
    ready,
    questionParam,
    questions,
    questionsReady,
    ensure,
    create,
    navigate,
  ]);

  useEffect(() => {
    if (!owner) return;
    let cancelled = false;
    async function loadModels() {
      try {
        const all = await models(owner);
        if (!cancelled) {
          setConfigs(all);
          setModelError("");
        }
      } catch (error) {
        if (!cancelled) {
          setConfigs([]);
          setModelError((error as Error).message);
        }
      }
    }
    void loadModels();
    return () => {
      cancelled = true;
    };
  }, [owner]);

  if (!ready || !session) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingSpinner size="sm" showLabel />
      </div>
    );
  }

  const question = session.questionId
    ? questions.find((item) => item.id === session.questionId)
    : undefined;

  return (
    <ChatThread
      key={`${owner}:${session.id}`}
      owner={owner}
      session={session}
      question={question}
      questions={questions}
      configs={configs}
      modelError={modelError}
    />
  );
}

function ChatThread({
  owner,
  session,
  question,
  questions,
  configs,
  modelError,
}: {
  owner: string;
  session: AssistantSession;
  question?: Question;
  questions: Question[];
  configs: Model[];
  modelError: string;
}) {
  const { t } = useTranslation();
  const updateSession = useAssistantStore((state) => state.update);
  const removeSession = useAssistantStore((state) => state.remove);
  const updateQuestion = useAppStore((state) => state.updateQuestion);
  const addQuestion = useAppStore((state) => state.addQuestion);
  const presetsKey = `prompts:${owner}`;
  const [presets, setPresets] = useState<string[]>(() => {
    try {
      const stored: unknown = JSON.parse(
        localStorage.getItem(presetsKey) ?? "[]",
      );
      return Array.isArray(stored)
        ? stored.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState("");
  const [variant, setVariant] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const messages = session.messages;
  const modelId = configs.some((config) => config.id === session.modelId)
    ? (session.modelId ?? "")
    : (configs[0]?.id ?? "");
  const trimmed = text.trim();
  const canSavePreset = !!trimmed && !presets.includes(trimmed);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, busy]);

  function chooseQuestion(item: Question | null) {
    updateSession(session.id, { questionId: item?.id });
  }

  function savePreset() {
    if (!canSavePreset) return;
    const next = [...presets, trimmed];
    localStorage.setItem(presetsKey, JSON.stringify(next));
    setPresets(next);
  }

  function removePreset(value: string) {
    const next = presets.filter((item) => item !== value);
    localStorage.setItem(presetsKey, JSON.stringify(next));
    setPresets(next);
  }

  async function send(prompt: string, generate = false) {
    const model = configs.find((item) => item.id === modelId);
    if (!model || busy || !prompt.trim()) return;
    setBusy(true);
    setNotice("");
    try {
      const context = question
        ? t("assistant.prompt.questionContext", {
            question: JSON.stringify(questionSchema.parse(question)),
          })
        : "";
      const next: Messages = [
        ...messages.slice(-20),
        { role: "user", content: prompt },
      ];
      const request = next.map((message, index) =>
        index === next.length - 1
          ? {
              ...message,
              content:
                context + prompt + (generate ? "\n" + conversionPrompt : ""),
            }
          : message,
      );
      const content = await chat(model, request);
      updateSession(session.id, {
        title: session.title || prompt.trim().slice(0, 36),
        messages: [
          ...messages,
          { role: "user", content: prompt },
          { role: "assistant", content },
        ],
      });
      setText("");
      if (generate || !draft) {
        setVariant(generate);
        setDraft(
          generate ? content.replace(/^```json\s*|\s*```$/g, "") : content,
        );
      }
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!question || busy || !draft.trim()) return;
    setBusy(true);
    try {
      if (variant) {
        const parsed: unknown = JSON.parse(draft);
        const [item] = questionSchema
          .array()
          .length(1)
          .parse(Array.isArray(parsed) ? parsed : [parsed]);
        await addQuestion({ ...question, ...item });
      } else {
        await updateQuestion(question.id, { explanation: draft });
      }
      setDraft("");
      setNotice(t("assistant.saved"));
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto flex h-[calc(100svh-5.5rem)] min-h-[420px] w-full max-w-[800px] flex-col text-sm md:h-[calc(100svh-6.5rem)] xl:h-[calc(100svh-7.5rem)]">
      <header className="flex items-center gap-2 border-b pb-3">
        <Combobox
          items={questions}
          itemToStringLabel={(item: Question) => item.stem}
          value={question ?? null}
          onValueChange={chooseQuestion}
        >
          <ComboboxInput
            aria-label={t("assistant.questionSelectAria")}
            placeholder={t("assistant.questionPlaceholder")}
            showClear
            className="w-full max-w-sm"
          />
          <ComboboxContent>
            <ComboboxEmpty>{t("nav.noResults")}</ComboboxEmpty>
            <ComboboxList>
              {(item: Question) => (
                <ComboboxItem key={item.id} value={item}>
                  {item.stem.slice(0, 90)}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <span className="mr-auto" />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("assistant.deleteSession")}
                disabled={busy}
                onClick={() => removeSession(session.id)}
              />
            }
          >
            <Trash2 />
          </TooltipTrigger>
          <TooltipContent>{t("assistant.deleteSession")}</TooltipContent>
        </Tooltip>
      </header>
      {question && (
        <p className="line-clamp-2 border-b py-2 text-xs leading-5 text-muted-foreground">
          {question.stem}
        </p>
      )}
      <div
        ref={scrollRef}
        className="nice-scrollbar flex-1 space-y-5 overflow-y-auto py-5 pr-1"
      >
        {!messages.length && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted-foreground">
            <Bot className="size-6" aria-hidden="true" />
            <p>{t("assistant.empty")}</p>
          </div>
        )}
        {messages.map((message, index) => {
          const isUser = message.role === "user";
          return (
            <div
              key={`${index}-${message.role}`}
              className={cn(
                "flex items-start gap-2",
                isUser ? "justify-end" : "justify-start",
              )}
            >
              {!isUser && (
                <span
                  className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  aria-hidden="true"
                >
                  <Bot className="size-3.5" />
                </span>
              )}
              <div
                className={cn(
                  "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 leading-7",
                  isUser
                    ? "rounded-br-md bg-accent text-accent-foreground"
                    : "rounded-bl-md bg-muted/70 text-foreground",
                )}
              >
                {message.content}
              </div>
            </div>
          );
        })}
        {busy && (
          <div
            className="flex items-center gap-2 text-xs text-muted-foreground"
            role="status"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-muted">
              <Bot className="size-3.5" aria-hidden="true" />
            </span>
            <span className="motion-safe:animate-pulse">
              {t("assistant.sending")}
            </span>
          </div>
        )}
      </div>
      {question && draft && (
        <details className="border-t py-3 text-xs">
          <summary className="cursor-pointer text-muted-foreground">
            {variant ? t("assistant.previewVariant") : t("assistant.editDraft")}
          </summary>
          <Textarea
            className="my-2 w-full resize-none rounded-md"
            rows={6}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button size="sm" disabled={busy} onClick={() => void save()}>
            <Save />
            {variant
              ? t("assistant.confirmVariant")
              : t("assistant.confirmExplanation")}
          </Button>
        </details>
      )}
      <div className="border-t pt-3">
        {(question || presets.length > 0) && (
          <div className="flex flex-wrap items-center gap-1 pb-2">
            {question && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!modelId || busy}
                  onClick={() => void send(t("assistant.prompt.explain"))}
                >
                  {t("assistant.generateExplanation")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!modelId || busy}
                  onClick={() => void send(t("assistant.prompt.variant"), true)}
                >
                  {t("assistant.generateVariant")}
                </Button>
              </>
            )}
            {presets.map((preset) => (
              <span key={preset} className="inline-flex items-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setText(preset)}
                >
                  {preset.slice(0, 14)}
                </Button>
                <Button
                  aria-label={t("assistant.deletePreset")}
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => removePreset(preset)}
                >
                  <X />
                </Button>
              </span>
            ))}
          </div>
        )}
        <div className="rounded-xl border border-input bg-card p-3 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
          <Textarea
            placeholder={t("assistant.placeholder")}
            className="max-h-48 min-h-14 resize-none border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0 md:text-sm dark:bg-transparent"
            rows={2}
            value={text}
            disabled={busy}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void send(text);
              }
            }}
          />
          <div className="mt-2 flex items-center gap-1.5">
            {configs.length ? (
              <Select
                aria-label={t("assistant.modelAria")}
                itemToStringLabel={labelFrom(
                  configs.map((config) => ({
                    value: config.id,
                    label: `${config.model} · ${config.storage} · ${config.id.slice(0, 6)}`,
                  })),
                )}
                value={modelId}
                onValueChange={(value) =>
                  value && updateSession(session.id, { modelId: value })
                }
              >
                <SelectTrigger
                  size="sm"
                  className="h-7 min-w-0 max-w-[14rem] border-0 bg-transparent pl-1 text-xs text-muted-foreground shadow-none hover:bg-muted focus-visible:ring-0"
                >
                  <Bot className="size-3.5 shrink-0" aria-hidden="true" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {configs.map((config) => (
                    <SelectItem key={config.id} value={config.id}>
                      {config.model} · {config.storage} ·{" "}
                      {config.id.slice(0, 6)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Link
                to="/settings"
                className="px-1 text-xs text-muted-foreground hover:text-foreground"
              >
                {t("assistant.addModel")}
              </Link>
            )}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("assistant.savePreset")}
                    disabled={!canSavePreset || busy}
                    onClick={savePreset}
                  />
                }
              >
                <BookmarkPlus />
              </TooltipTrigger>
              <TooltipContent>{t("assistant.savePreset")}</TooltipContent>
            </Tooltip>
            <Button
              size="sm"
              className="ml-auto"
              disabled={!modelId || busy || !trimmed}
              onClick={() => void send(text)}
            >
              <Send />
              {busy ? t("assistant.sending") : t("assistant.send")}
            </Button>
          </div>
        </div>
        {(notice || modelError) && (
          <p
            role="status"
            className="mt-2 break-words text-xs text-muted-foreground"
          >
            {notice || modelError}
          </p>
        )}
      </div>
    </section>
  );
}
