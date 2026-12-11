import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Bot,
  Check,
  CheckCircle2,
  ChevronRight,
  Columns2,
  Flag,
  Keyboard,
  Lightbulb,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ProgressBar, ScoreRing } from "@/components/shared";
import type { Question } from "@/model/mock-data";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

interface PracticeSessionProps {
  questions: Question[];
  title: string;
  subtitle?: string;
  onExit: () => void;
}

export function PracticeSession({
  questions,
  title,
  subtitle,
  onExit,
}: PracticeSessionProps) {
  const banks = useAppStore((state) => state.banks);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [showAI, setShowAI] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [showExit, setShowExit] = useState(false);
  const [finished, setFinished] = useState(false);
  const [reported, setReported] = useState(false);
  const [aiInput, setAiInput] = useState("");
  const [aiExtra, setAiExtra] = useState("");
  const question = questions[currentIndex]!;
  const bank = banks.find((item) => item.id === question.bankId);
  const isSubjective = question.type === "填空题" || question.type === "简答题";
  const answeredCount = Object.keys(results).length;
  const correctCount = Object.values(results).filter(Boolean).length;
  const isLast = currentIndex === questions.length - 1;

  const isCorrect = useCallback(() => {
    if (question.type === "简答题") return true;
    if (question.type === "填空题") {
      const inputs =
        selected[0]?.split(/[，,]/).map((item) => item.trim()) ?? [];
      return question.answer.every((answer, index) => inputs[index] === answer);
    }
    return (
      selected.length === question.answer.length &&
      selected.every((item) => question.answer.includes(item))
    );
  }, [question.answer, question.type, selected]);

  const submit = useCallback(() => {
    if (selected.length === 0 || !selected[0]?.trim()) return;
    setSubmitted(true);
    if (!isSubjective || question.type === "填空题") {
      setResults((previous) => ({ ...previous, [question.id]: isCorrect() }));
    }
  }, [isCorrect, isSubjective, question.id, question.type, selected]);

  const next = useCallback(() => {
    if (isLast) {
      setFinished(true);
      return;
    }
    setCurrentIndex((index) => index + 1);
    setSelected([]);
    setSubmitted(false);
    setShowAI(false);
    setReported(false);
    setAiExtra("");
  }, [isLast]);

  const skip = () => {
    setResults((previous) => ({ ...previous, [question.id]: false }));
    next();
  };

  const selfGrade = (correct: boolean) => {
    setResults((previous) => ({ ...previous, [question.id]: correct }));
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return;
      if (event.key === "Enter") {
        event.preventDefault();
        if (!submitted) submit();
        else next();
        return;
      }
      if (!submitted && !isSubjective) {
        const upper = event.key.toUpperCase();
        const numeric = Number(event.key);
        let letter = "";
        if (/^[A-D]$/.test(upper)) letter = upper;
        else if (numeric >= 1 && numeric <= 4)
          letter = String.fromCharCode(64 + numeric);
        if (!letter) return;
        const optionIndex = letter.charCodeAt(0) - 65;
        if (optionIndex >= question.options.length) return;
        if (question.type === "多选题") {
          setSelected((previous) =>
            previous.includes(letter)
              ? previous.filter((item) => item !== letter)
              : [...previous, letter],
          );
        } else {
          setSelected([letter]);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentIndex, isSubjective, next, question, selected, submit, submitted]);

  const restart = () => {
    setCurrentIndex(0);
    setSelected([]);
    setSubmitted(false);
    setResults({});
    setFinished(false);
    setShowAI(false);
  };

  if (finished) {
    const score = Math.round((correctCount / questions.length) * 100);
    return (
      <div className="page-enter mx-auto max-w-4xl">
        <Card className="overflow-hidden border-0 bg-transparent text-center">
          <CardContent className="relative px-6 py-10 md:py-14">
            <div className="soft-grid absolute inset-0 opacity-50" />
            <div className="relative">
              <Badge
                variant="secondary"
                className="mb-5 bg-primary/10 text-primary"
              >
                本次练习已完成
              </Badge>
              <h1 className="font-heading text-3xl font-semibold tracking-[-0.04em]">
                今天的努力，已经变成记忆。
              </h1>
              <p className="mt-3 text-sm text-muted-foreground">
                {title} · 共完成 {questions.length} 道题
              </p>
              <div className="mt-8 flex justify-center">
                <ScoreRing
                  value={score}
                  size={148}
                  stroke={11}
                  label="本次正确率"
                />
              </div>
              <div className="mx-auto mt-8 grid max-w-lg grid-cols-3 divide-x rounded-2xl border bg-card py-4">
                <div>
                  <div className="text-xl font-semibold text-primary">
                    {correctCount}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    回答正确
                  </div>
                </div>
                <div>
                  <div className="text-xl font-semibold text-[#ce6d4b]">
                    {questions.length - correctCount}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    待巩固
                  </div>
                </div>
                <div>
                  <div className="text-xl font-semibold">+2.8%</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    掌握度提升
                  </div>
                </div>
              </div>
              <p className="mx-auto mt-6 max-w-md text-xs leading-5 text-muted-foreground">
                答错的题目已自动加入对应项目错题本。Mock
                调度结果：建议在明天进行下一次巩固。
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button variant="outline" onClick={restart}>
                  <RotateCcw />
                  再练一遍
                </Button>
                <Button onClick={onExit}>
                  返回任务列表
                  <ArrowRight />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="page-enter mx-auto max-w-7xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowExit(true)}
            aria-label="退出练习"
          >
            <ArrowLeft />
          </Button>
          <div>
            <h1 className="text-sm font-semibold">{title}</h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {subtitle ?? "按当前记忆收益排序"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Keyboard className="size-4" />
          <span className="hidden sm:inline">A–D 作答</span>
          <kbd className="rounded border bg-card px-1.5 py-0.5">Enter</kbd>
          <span className="hidden sm:inline">确认 / 下一题</span>
        </div>
      </div>
      <div className="mb-5 flex items-center gap-4">
        <ProgressBar
          value={(currentIndex / questions.length) * 100}
          className="h-2 flex-1"
        />
        <span className="shrink-0 font-heading text-xs font-medium">
          <span className="text-lg text-primary">{currentIndex + 1}</span>
          <span className="text-muted-foreground"> / {questions.length}</span>
        </span>
      </div>
      <div
        className={cn(
          "grid items-start gap-5",
          showAI && "xl:grid-cols-[minmax(0,1fr)_330px]",
        )}
      >
        <Card className="border-border/60 bg-card">
          <CardContent className="p-5 md:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{question.type}</Badge>
              <Badge variant="outline" style={{ color: bank?.color }}>
                {bank?.name ?? "综合练习"}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {question.difficulty} · 预计 45 秒
              </span>
              <div className="ml-auto flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() =>
                    setBookmarks((previous) => {
                      const nextSet = new Set(previous);
                      if (nextSet.has(question.id)) nextSet.delete(question.id);
                      else nextSet.add(question.id);
                      return nextSet;
                    })
                  }
                  aria-label="收藏题目"
                >
                  {bookmarks.has(question.id) ? (
                    <BookmarkCheck className="text-primary" />
                  ) : (
                    <Bookmark />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setReported(true)}
                  aria-label="反馈题目"
                >
                  <Flag className={reported ? "text-[#ce6d4b]" : undefined} />
                </Button>
              </div>
            </div>
            {reported && (
              <div className="mt-3 text-xs text-primary">
                已记录题目反馈（Mock）
              </div>
            )}
            <h2 className="mt-6 text-lg leading-8 font-medium tracking-[-0.015em] md:text-xl md:leading-9">
              {question.stem}
            </h2>
            <div className="mt-7">
              {isSubjective ? (
                <div>
                  <textarea
                    value={selected[0] ?? ""}
                    onChange={(event) => setSelected([event.target.value])}
                    disabled={submitted}
                    placeholder={
                      question.type === "填空题"
                        ? "多个空请使用逗号分隔，例如：32，128"
                        : "输入你的答案，提交后对照解析进行自评…"
                    }
                    className="nice-scrollbar min-h-32 w-full resize-y rounded-xl border bg-muted/30 p-4 text-sm leading-6 outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/10"
                  />
                  <div className="mt-2 text-xs text-muted-foreground">
                    支持 Markdown 与 LaTeX 公式（演示）
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {question.options.map((option, index) => {
                    const letter = String.fromCharCode(65 + index);
                    const active = selected.includes(letter);
                    const isAnswer = question.answer.includes(letter);
                    const wrongSelected = submitted && active && !isAnswer;
                    return (
                      <button
                        type="button"
                        key={option}
                        disabled={submitted}
                        onClick={() => {
                          if (question.type === "多选题")
                            setSelected((previous) =>
                              previous.includes(letter)
                                ? previous.filter((item) => item !== letter)
                                : [...previous, letter],
                            );
                          else setSelected([letter]);
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border bg-card p-3.5 text-left text-sm transition-all hover:border-primary/40 hover:bg-primary/[0.025] md:p-4",
                          active &&
                            !submitted &&
                            "border-primary bg-primary/[0.055] ring-1 ring-primary/20",
                          submitted &&
                            isAnswer &&
                            "border-primary/50 bg-primary/[0.07]",
                          wrongSelected &&
                            "border-[#ce6d4b]/50 bg-[#ce6d4b]/[0.06]",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold",
                            active &&
                              "border-primary bg-primary text-primary-foreground",
                            submitted &&
                              isAnswer &&
                              "border-primary bg-primary text-primary-foreground",
                            wrongSelected &&
                              "border-[#ce6d4b] bg-[#ce6d4b] text-white",
                          )}
                        >
                          {letter}
                        </span>
                        <span className="flex-1 leading-6">{option}</span>
                        {submitted && isAnswer && (
                          <CheckCircle2 className="size-5 shrink-0 text-primary" />
                        )}
                        {wrongSelected && (
                          <XCircle className="size-5 shrink-0 text-[#ce6d4b]" />
                        )}
                        {!submitted && question.type === "多选题" && (
                          <span
                            className={cn(
                              "size-4 rounded border",
                              active && "border-primary bg-primary",
                            )}
                          />
                        )}
                        {!submitted && question.type !== "多选题" && active && (
                          <Check className="size-4 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {submitted && (
              <div className="mt-6 rounded-2xl border border-primary/15 bg-primary/[0.045] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <Lightbulb className="size-4" />
                  答案与解析
                </div>
                <div className="mt-3 text-sm leading-7 text-foreground/80">
                  {question.explanation}
                </div>
                {question.type === "简答题" && !(question.id in results) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-primary/10 pt-4">
                    <span className="mr-2 text-xs text-muted-foreground">
                      对照解析，请自评：
                    </span>
                    <Button size="sm" onClick={() => selfGrade(true)}>
                      <Check />
                      我答对了
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => selfGrade(false)}
                    >
                      <X />
                      还需巩固
                    </Button>
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-primary/10 pt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowAI((value) => !value)}
                  >
                    <Bot />
                    {showAI ? "收起 AI 辅导" : "AI 追问这道题"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowCompare(true)}
                  >
                    <Columns2 />
                    查看易混对比
                  </Button>
                </div>
              </div>
            )}
            <div className="mt-7 flex items-center justify-between gap-3 border-t pt-5">
              <Button
                variant="ghost"
                size="sm"
                onClick={skip}
                disabled={submitted}
              >
                跳过此题
                <ChevronRight />
              </Button>
              {!submitted ? (
                <Button
                  size="lg"
                  onClick={submit}
                  disabled={selected.length === 0}
                >
                  确认答案
                  <kbd className="ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-normal">
                    Enter
                  </kbd>
                </Button>
              ) : (
                <Button
                  size="lg"
                  onClick={next}
                  disabled={
                    question.type === "简答题" && !(question.id in results)
                  }
                >
                  {isLast ? "完成练习" : "下一题"}
                  <ArrowRight />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
        {showAI && (
          <Card className="border-primary/15 bg-primary/[0.025] xl:sticky xl:top-24">
            <CardContent className="p-5">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Bot className="size-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold">AI 学习助手</div>
                  <div className="text-[10px] text-muted-foreground">
                    基于当前题目 · Mock
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="ml-auto"
                  onClick={() => setShowAI(false)}
                >
                  <X />
                </Button>
              </div>
              <div className="mt-5 rounded-xl rounded-tl-sm bg-card p-4 text-xs leading-6 text-foreground/80 shadow-sm">
                可以把这道题理解为一次“确认彼此状态”的过程。先抓住题干中的{" "}
                <strong>{question.tags[0]}</strong>
                ，再逐项判断，而不是死记选项位置。
              </div>
              <div className="mt-3 space-y-2">
                {["换个生活化例子", "出一道变式题", "帮我总结记忆口诀"].map(
                  (prompt) => (
                    <button
                      type="button"
                      key={prompt}
                      onClick={() =>
                        setAiExtra(
                          `${prompt}：可以围绕“${question.tags[0]}”的核心定义，先判断适用条件，再用一个反例验证自己的理解。`,
                        )
                      }
                      className="block w-full rounded-lg border bg-card px-3 py-2 text-left text-xs transition hover:border-primary/30"
                    >
                      {prompt}
                    </button>
                  ),
                )}
              </div>
              {aiExtra && (
                <div className="mt-3 rounded-xl rounded-tl-sm bg-primary/[0.08] p-3 text-xs leading-6 text-foreground/75">
                  {aiExtra}
                </div>
              )}
              <form
                className="mt-4 flex items-center gap-2 rounded-xl border bg-card p-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!aiInput.trim()) return;
                  setAiExtra(
                    `关于“${aiInput}”：建议先回到题干的关键限定词，再结合上面的解析逐条验证。这里是 Mock 辅导回复。`,
                  );
                  setAiInput("");
                }}
              >
                <input
                  value={aiInput}
                  onChange={(event) => setAiInput(event.target.value)}
                  placeholder="继续追问…"
                  className="min-w-0 flex-1 bg-transparent px-1 text-xs outline-none"
                />
                <Button size="icon-sm" aria-label="发送" type="submit">
                  <ArrowRight />
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
      <Dialog open={showCompare} onOpenChange={setShowCompare}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>易混题并排辨析</DialogTitle>
            <DialogDescription>
              关注加粗差异词，避免“记串台”。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border p-4">
              <Badge variant="secondary">当前题</Badge>
              <p className="mt-3 text-sm leading-6">{question.stem}</p>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                {question.explanation}
              </p>
            </div>
            <div className="rounded-xl border bg-muted/30 p-4">
              <Badge variant="outline">相似题 · 91%</Badge>
              <p className="mt-3 text-sm leading-6">
                TCP{" "}
                <mark className="rounded bg-[#f3cf7b]/50 px-1">四次挥手</mark>
                过程中，第二次挥手报文表示什么？
              </p>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                第二次挥手是服务器收到 FIN 后返回
                ACK，只表示服务器已知晓客户端关闭请求。
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={showExit} onOpenChange={setShowExit}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>暂时离开练习？</DialogTitle>
            <DialogDescription>
              当前答题进度会保留在本次 Mock 会话中，你可以稍后继续。
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowExit(false)}>
              继续练习
            </Button>
            <Button onClick={onExit}>保存并退出</Button>
          </div>
        </DialogContent>
      </Dialog>
      <div className="mt-4 text-center text-[11px] text-muted-foreground">
        已作答 {answeredCount} 题 · 答对 {correctCount} 题 ·
        数据仅保留在本次演示
      </div>
    </div>
  );
}
