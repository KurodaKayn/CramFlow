import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar, ScoreRing } from "@/components/shared";
import type { Question } from "@/model/mock-data";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export type PracticeData = {
  id: string;
  bankId: string;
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
  subtitle,
  onExit,
  initialSession,
  daily = false,
}: PracticeSessionProps) {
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
        if (question.type !== "多选题") return [value];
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
      if (question.type === "简答题" && !rating) {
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
      const options =
        question.type === "判断题" ? ["正确", "错误"] : question.options;
      if (Number.isInteger(index) && index >= 0 && index < options.length)
        choose(
          question.type === "判断题"
            ? options[index]
            : String.fromCharCode(65 + index),
        );
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [question, answer, submitted, result, next, save, choose]);
  if (!session)
    return (
      <div className="p-8">
        {error || (questions.length ? "正在载入练习…" : "没有可练习的题目")}
        <Button variant="ghost" onClick={onExit}>
          返回
        </Button>
      </div>
    );
  const values = Object.values(session.results);
  const correct = values.filter((r) => r.correct).length;
  if (!question)
    return (
      <Card className="mx-auto max-w-3xl text-center">
        <CardContent className="space-y-6 p-10">
          <h1 className="text-xl">本次练习已完成</h1>
          <div className="flex justify-center">
            <ScoreRing
              value={Math.round((correct / session.questions.length) * 100)}
              size={148}
              label="本次正确率"
            />
          </div>
          <p>
            共 {values.length} 题 · 答对 {correct} 题 · 记录已保存
          </p>
          <Button onClick={onExit}>返回项目</Button>
        </CardContent>
      </Card>
    );
  const options =
    question.type === "判断题" ? ["正确", "错误"] : question.options;
  const selected = result?.answer ?? answer;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon"
          onClick={onExit}
          aria-label="保存并退出"
        >
          <ArrowLeft />
        </Button>
        <div>
          <h1 className="text-sm font-semibold">{title}</h1>
          <p className="text-xs text-muted-foreground">
            {subtitle ?? "已提交作答自动保存，可随时退出续练"}
          </p>
        </div>
      </div>
      <ProgressBar value={(session.cursor / session.questions.length) * 100} />
      <Card>
        <CardContent className="space-y-6 p-6 md:p-8">
          <div className="flex items-center justify-between">
            <Badge variant="secondary">{question.type}</Badge>
            <span className="text-xs text-muted-foreground">
              {session.cursor + 1} / {session.questions.length} ·
              字母/数字选择，Enter 确认
            </span>
          </div>
          <div className="text-lg leading-8">
            <Markdown>{question.stem}</Markdown>
          </div>
          {options.length > 0 && (
            <div className="space-y-3">
              {options.map((option, index) => {
                const value =
                  question.type === "判断题"
                    ? option
                    : String.fromCharCode(65 + index);
                return (
                  <button
                    key={index}
                    disabled={submitted || busy}
                    onClick={() => choose(value)}
                    className={cn(
                      "flex w-full gap-3 rounded-xl border p-4 text-left text-sm",
                      selected.includes(value) && "border-primary bg-primary/5",
                      submitted &&
                        question.answer.includes(value) &&
                        "ring-2 ring-primary/40",
                    )}
                  >
                    <span>{String.fromCharCode(65 + index)}.</span>
                    <Markdown>{option}</Markdown>
                  </button>
                );
              })}
            </div>
          )}
          {options.length === 0 && question.type === "填空题" && (
            <div className="space-y-3">
              {question.answer.map((_, index) => (
                <label key={index} className="block text-xs">
                  第 {index + 1} 空
                  <input
                    disabled={submitted || busy}
                    value={selected[index] ?? ""}
                    onChange={(e) =>
                      setAnswer((old) => {
                        const copy = [...old];
                        copy[index] = e.target.value;
                        return copy;
                      })
                    }
                    className="mt-1 block w-full rounded-lg border bg-transparent p-3 text-sm"
                  />
                </label>
              ))}
            </div>
          )}
          {options.length === 0 && question.type !== "填空题" && (
            <textarea
              aria-label="简答作答"
              disabled={submitted || busy}
              value={selected[0] ?? ""}
              onChange={(e) => setAnswer([e.target.value])}
              placeholder="写下答案，再对照参考答案自评"
              className="min-h-36 w-full rounded-xl border bg-transparent p-4 text-sm"
            />
          )}
          {submitted && (
            <div className="space-y-3 rounded-xl bg-muted/50 p-5">
              <h2 className="text-sm font-semibold">
                {result && (result.correct ? "回答正确" : "还需巩固")}
                {!result && "请对照参考答案自评"}
              </h2>
              {question.answer.map((a, i) => (
                <div key={i} className="text-sm">
                  <span>
                    {question.type === "填空题"
                      ? `第 ${i + 1} 空：${result?.blanks[i] ? "✓" : "×"} `
                      : "参考答案："}
                  </span>
                  <Markdown>{a}</Markdown>
                </div>
              ))}
              <Markdown>{question.explanation || "暂无解析"}</Markdown>
              <a
                className="text-xs underline"
                target="_blank"
                rel="noopener noreferrer"
                href={`/assistant?question=${encodeURIComponent(question.id)}`}
              >
                向 AI 追问或生成解析
              </a>
              {question.type === "简答题" && !result && (
                <div className="flex flex-wrap gap-2">
                  {["忘记", "困难", "良好", "轻松"].map((label, i) => (
                    <Button
                      key={label}
                      variant="outline"
                      disabled={busy}
                      onClick={() => void save(i + 1)}
                    >
                      {i + 1} · {label}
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
          <div className="flex justify-end border-t pt-5">
            {result ? (
              <Button disabled={busy} onClick={() => void next()}>
                {session.cursor === session.questions.length - 1
                  ? "完成练习"
                  : "下一题"}
                <ArrowRight />
              </Button>
            ) : (
              !revealed && (
                <Button
                  disabled={
                    busy ||
                    (question.type === "填空题"
                      ? question.answer.some((_, i) => !answer[i]?.trim())
                      : !answer[0]?.trim())
                  }
                  onClick={() => void save()}
                >
                  确认答案
                </Button>
              )
            )}
          </div>
        </CardContent>
      </Card>
      <p className="text-center text-xs text-muted-foreground">
        已作答 {values.length} 题 · 答对 {correct} 题 · 提交与进度均保存在服务器
      </p>
    </div>
  );
}
