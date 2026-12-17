import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { ArrowLeft, ArrowRight, Check, Lightbulb, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ProgressBar, ScoreRing } from "@/components/shared";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Question } from "@/model/mock-data";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export type PracticeData = {
  id: string;
  bankId: string;
  planId?: string;
  questions: Question[];
  cursor: number;
  results: Record<
    string,
    { answer: string[]; correct: boolean; blanks: boolean[]; rating: number }
  >;
};
const Markdown = ({ children }: { children: string }) => (
  <ReactMarkdown
    remarkPlugins={[remarkGfm, remarkMath]}
    rehypePlugins={[rehypeKatex]}
  >
    {children}
  </ReactMarkdown>
);
interface PracticeSessionProps {
  questions: Question[];
  title: string;
  subtitle?: string;
  onExit: () => void;
  initialSession?: PracticeData;
  daily?: boolean;
}
import { useAppStore } from "@/model/store";
export function PracticeSession({
  questions,
  title,
  subtitle: _subtitle,
  onExit,
  initialSession,
  daily = false,
}: PracticeSessionProps) {
  const { t } = useTranslation();
  const [session, setSession] = useState<PracticeData | undefined>(
    initialSession,
  );
  const [answer, setAnswer] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const starting = useRef(false);
  const locked = useRef(false);
  useEffect(() => {
    if (session || starting.current || !questions.length) return;
    starting.current = true;
    api<PracticeData>("/practice", "POST", {
      bankId: questions[0].bankId,
      daily,
      offset: -new Date().getTimezoneOffset(),
      ids: questions.map((q) => q.id),
    })
      .then(setSession)
      .catch((e) => setError(e.message));
  }, [questions, session, daily]);
  const question = session?.questions[session.cursor];
  const result = question && session?.results[question.id];
  const submitted = !!result || revealed;
  const choose = useCallback(
    (value: string) => {
      if (!question || submitted || busy) return;
      setAnswer((previous) => {
        if (question.type !== "multiple") return [value];
        return previous.includes(value)
          ? previous.filter((a) => a !== value)
          : [...previous, value];
      });
    },
    [question, submitted, busy],
  );
  const save = useCallback(
    async (rating?: number) => {
      if (!session || !question || locked.current) return;
      if (question.type === "essay" && !rating) {
        setRevealed(true);
        return;
      }
      locked.current = true;
      setBusy(true);
      setError("");
      try {
        setSession(
          await api<PracticeData>(`/practice/${session.id}/answer`, "POST", {
            questionId: question.id,
            answer,
            rating,
          }),
        );
      } catch (e) {
        setError((e as Error).message);
      } finally {
        locked.current = false;
        setBusy(false);
      }
    },
    [session, question, answer],
  );
  const next = useCallback(async () => {
    if (!session || !question || !result || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      setSession(
        await api<PracticeData>(`/practice/${session.id}/next`, "POST", {
          questionId: question.id,
        }),
      );
      setAnswer([]);
      setRevealed(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }, [session, question, result]);
  const autoNext = useAppStore((s) => s.practice.autoNext);
  useEffect(() => {
    if (!autoNext || !result?.correct || busy || error || !question) return;
    const timer = setTimeout(() => void next(), 1500);
    return () => clearTimeout(timer);
  }, [autoNext, result, busy, error, question, next]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(
          (event.target as HTMLElement).tagName,
        ) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat
      )
        return;
      if (event.key === "Enter") {
        event.preventDefault();
        if (result) void next();
        else if (!submitted && answer.some((a) => a.trim())) void save();
      }
      if (!question || submitted) return;
      const index = /^[a-z]$/i.test(event.key)
        ? event.key.toUpperCase().charCodeAt(0) - 65
        : Number(event.key) - 1;
      const count = question.type === "truefalse" ? 2 : question.options.length;
      if (Number.isInteger(index) && index >= 0 && index < count)
        choose(
          question.type === "truefalse"
            ? (["T", "F"][index] as string)
            : String.fromCharCode(65 + index),
        );
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [question, answer, submitted, result, next, save, choose]);
  if (!session)
    return (
      <div className="p-8">
        {error ||
          (questions.length ? t("practice.loading") : t("practice.empty"))}
        <Button variant="ghost" onClick={onExit}>
          {t("common.back")}
        </Button>
      </div>
    );
  const values = Object.values(session.results);
  const correct = values.filter((r) => r.correct).length;
  if (!question)
    return (
      <section className="mx-auto max-w-[800px] space-y-6 py-10 text-center text-sm">
        <h1 className="text-xl">{t("practice.done")}</h1>
        <div className="flex justify-center">
          <ScoreRing
            value={Math.round((correct / session.questions.length) * 100)}
            size={148}
            label={t("practice.accuracy")}
          />
        </div>
        <p>
          {t("practice.summary", {
            total: values.length,
            correct,
          })}
        </p>
        <Button onClick={onExit}>{t("practice.backToProject")}</Button>
      </section>
    );
  const isTF = question.type === "truefalse";
  const optionLabels = isTF
    ? [t("question.tf.true"), t("question.tf.false")]
    : question.options;
  const optionValues = isTF ? ["T", "F"] : question.options;
  const selected = result?.answer ?? answer;
  const isBlank = question.type === "blank";
  const typeKey = `question.type.${question.type}`;
  return (
    <div className="mx-auto max-w-[800px] space-y-5 [overflow-wrap:anywhere]">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onExit}
          aria-label={t("practice.exit")}
        >
          <ArrowLeft />
        </Button>
        <div>
          <h1 className="text-sm font-semibold">{title}</h1>
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={t("practice.keyboardHint")}
                className="ml-auto shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2"
              >
                <Lightbulb className="size-4" />
              </button>
            }
          />
          <TooltipContent side="bottom">
            {t("practice.keyboardHint")}
          </TooltipContent>
        </Tooltip>
        <span className="shrink-0 text-sm tabular-nums">
          {session.cursor + 1} / {session.questions.length}
        </span>
      </div>
      <ProgressBar value={(values.length / session.questions.length) * 100} />
      <section className="space-y-4 pt-3 text-sm leading-6">
        <div className="flex items-start gap-3 overflow-x-auto text-lg font-medium leading-8">
          <span className="inline-flex shrink-0 items-center rounded-md border border-border bg-muted/60 px-3 py-0.5 text-sm font-medium text-muted-foreground leading-6">
            {t(typeKey)}
          </span>
          <Markdown>{question.stem}</Markdown>
        </div>
        {optionLabels.length > 0 && (
          <div className="divide-y border-y">
            {optionLabels.map((label, index) => {
              const value = optionValues[index]!;
              const picked = selected.includes(value);
              const correctOption =
                submitted && question.answer.includes(value);
              return (
                <button
                  type="button"
                  key={index}
                  disabled={submitted || busy}
                  onClick={() => choose(value)}
                  aria-pressed={picked}
                  className={cn(
                    "flex w-full items-start gap-3 px-3 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2",
                    picked
                      ? "bg-amber-100/55 dark:bg-amber-300/10"
                      : "enabled:hover:bg-muted/40",
                  )}
                >
                  {!isTF && (
                    <span
                      className={cn(
                        "w-5 shrink-0 text-center",
                        picked ? "font-semibold" : "text-muted-foreground",
                      )}
                    >
                      {String.fromCharCode(65 + index)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1 overflow-x-auto">
                    {isTF ? label : <Markdown>{label}</Markdown>}
                  </div>
                  {submitted && picked && !correctOption ? (
                    <X
                      aria-label={t("practice.needsWork")}
                      className="mt-1 size-4 shrink-0 text-destructive"
                    />
                  ) : (
                    (picked || correctOption) && (
                      <Check
                        aria-label={
                          correctOption ? t("practice.correct") : undefined
                        }
                        className="mt-1 size-4 shrink-0 text-primary"
                      />
                    )
                  )}
                </button>
              );
            })}
          </div>
        )}
        {optionLabels.length === 0 && isBlank && (
          <div className="space-y-3">
            {question.answer.map((_, index) => (
              <label key={index} className="block text-xs">
                {t("practice.blankIndex", { n: index + 1 })}
                <Input
                  disabled={submitted || busy}
                  value={selected[index] ?? ""}
                  onChange={(e) =>
                    setAnswer((old) => {
                      const copy = [...old];
                      copy[index] = e.target.value;
                      return copy;
                    })
                  }
                  className="mt-1 block w-full p-3"
                />
              </label>
            ))}
          </div>
        )}
        {optionLabels.length === 0 && !isBlank && (
          <Textarea
            aria-label={t("practice.essayAria")}
            disabled={submitted || busy}
            value={selected[0] ?? ""}
            onChange={(e) => setAnswer([e.target.value])}
            placeholder={t("practice.essayPlaceholder")}
            className="min-h-36 rounded-md p-4"
          />
        )}
        {submitted && (
          <div
            role="status"
            className={cn(
              "space-y-3 overflow-x-auto",
              !optionLabels.length && "border-t pt-5",
            )}
          >
            <h2 className="text-sm font-semibold">
              {result &&
                (result.correct
                  ? t("practice.correct")
                  : t("practice.needsWork"))}
              {!result && t("practice.selfRate")}
            </h2>
            {question.answer.map((a, i) => (
              <div key={i} className="text-sm">
                <span>
                  {question.type === "blank"
                    ? `${t("practice.blankIndex", { n: i + 1 })}：${result?.blanks[i] ? "✓" : "×"} `
                    : t("practice.referenceAnswer")}
                  {question.type === "truefalse"
                    ? t(a === "T" ? "question.tf.true" : "question.tf.false")
                    : a}
                </span>
              </div>
            ))}
            <Markdown>
              {question.explanation || t("practice.noExplanation")}
            </Markdown>
            <a
              className="text-xs underline"
              target="_blank"
              rel="noopener noreferrer"
              href={`/assistant?question=${encodeURIComponent(question.id)}`}
            >
              {t("practice.askAi")}
            </a>
            {question.type === "essay" && !result && (
              <div className="flex flex-wrap gap-2">
                {(["forgot", "hard", "good", "easy"] as const).map((key, i) => (
                  <Button
                    key={key}
                    variant="outline"
                    disabled={busy}
                    onClick={() => void save(i + 1)}
                  >
                    {i + 1} · {t(`practice.rating.${key}`)}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex empty:hidden">
          {result ? (
            <Button
              className="w-full"
              disabled={busy}
              onClick={() => void next()}
            >
              {session.cursor === session.questions.length - 1
                ? t("practice.finish")
                : t("practice.next")}
              <ArrowRight />
            </Button>
          ) : (
            !revealed && (
              <Button
                className="w-full"
                disabled={
                  busy ||
                  (question.type === "blank"
                    ? question.answer.some((_, i) => !answer[i]?.trim())
                    : !answer[0]?.trim())
                }
                onClick={() => void save()}
              >
                {t("practice.confirmAnswer")}
              </Button>
            )
          )}
        </div>
      </section>
    </div>
  );
}
