import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { PracticeData } from "@/features/practice";
import {
  BookOpen,
  Check,
  Play,
  RotateCcw,
  Settings2,
  Shuffle,
  Upload,
} from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared";
import { PracticeSession } from "@/features/practice";
import type { Question, QuestionType } from "@/model/mock-data";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

export function ProjectPracticePage() {
  const { bankId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const bank = useAppStore((state) =>
    state.banks.find((item) => item.id === bankId),
  );
  const allQuestions = useAppStore((state) => state.questions);
  const questions = allQuestions.filter(
    (question) => question.bankId === bankId,
  );
  const [activeSession, setActiveSession] = useState<PracticeData>();
  const [resumable, setResumable] = useState<PracticeData>();
  const [shuffleOptions, setShuffleOptions] = useState(
    () => useAppStore.getState().practice.shuffleOptions,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () =>
    api<PracticeData[]>("/practice")
      .then((items) =>
        setResumable(
          items
            .filter((s) => s.bankId === bankId && s.cursor < s.questions.length)
            .at(-1),
        ),
      )
      .catch((e) => setError(e.message));
  useEffect(() => {
    void refresh();
  }, [bankId]);
  const [count, setCount] = useState(10);
  const [type, setType] = useState<"混合题型" | QuestionType>("混合题型");
  const [shuffle, setShuffle] = useState(
    () => useAppStore.getState().practice.shuffleQuestions,
  );
  const [wrongFirst, setWrongFirst] = useState(
    searchParams.get("mode") === "mistakes",
  );
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const mode = searchParams.get("mode");

  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    let pool =
      type === "混合题型"
        ? [...questions]
        : questions.filter((question) => question.type === type);
    if (mode === "mistakes")
      pool = pool.filter((question) => question.inMistakes);
    if (wrongFirst) pool.sort((a, b) => b.wrongCount - a.wrongCount);
    if (shuffle) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    try {
      const session = await api<PracticeData>("/practice", "POST", {
        bankId,
        ids: pool.slice(0, count).map((q) => q.id),
        shuffle,
        shuffleOptions,
      });
      setActiveSession(session);
      setSessionQuestions(session.questions);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sessionQuestions.length > 0) {
    let sessionSubtitle = `${sessionQuestions.length} 道题 · 作答与进度自动保存`;
    if (mode === "mistakes") sessionSubtitle = "错题优先 · 连对后自动巩固";
    else if (mode === "confusables")
      sessionSubtitle = "易混题交替出现 · 强化差异边界";
    return (
      <PracticeSession
        questions={sessionQuestions}
        title={`${bank?.name ?? "项目"} · 抽题练习`}
        subtitle={sessionSubtitle}
        initialSession={activeSession}
        onExit={() => {
          setSessionQuestions([]);
          setActiveSession(undefined);
          void refresh();
          void useAppStore.getState().loadProjects();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="项目抽题练习"
        description="这是临时练习，不改变全局今日计划。抽题范围只来自当前复习项目。"
      />
      {resumable && (
        <Button
          className="mb-4"
          variant="outline"
          onClick={() => {
            setActiveSession(resumable);
            setSessionQuestions(resumable.questions);
          }}
        >
          继续上次练习（{Object.keys(resumable.results).length}/
          {resumable.questions.length}）
        </Button>
      )}
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <Card className="border-0 bg-card">
        <CardContent className="p-5 md:p-7">
          <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <BookOpen className="size-5" />
            </span>
            <div>
              <div className="text-sm font-semibold">{bank?.name}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                可练习明细 {questions.length} 道 · 项目总题量{" "}
                {bank?.questionCount ?? 0} 道
              </div>
            </div>
            <Badge variant="secondary" className="ml-auto">
              临时练习
            </Badge>
          </div>
          <div className="mt-7">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">抽题数量</span>
              <span className="text-primary">{count} 道</span>
            </div>
            <input
              type="range"
              min="2"
              max="20"
              step="2"
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
              className="mt-4 w-full accent-[var(--primary)]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
              <span>2 道</span>
              <span>20 道</span>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              按实际可用题量开始，不重复抽取。
            </p>
          </div>
          <div className="mt-7">
            <div className="text-sm font-medium">题目类型</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  "混合题型",
                  "单选题",
                  "多选题",
                  "判断题",
                  "填空题",
                  "简答题",
                ] as const
              ).map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setType(item)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs transition",
                    type === item &&
                      "border-primary bg-primary/[0.06] text-primary",
                  )}
                >
                  {type === item && <Check className="size-3.5" />}
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setShuffle((value) => !value)}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 text-left",
                shuffle && "border-primary/30 bg-primary/[0.035]",
              )}
            >
              <Shuffle className="size-4 text-primary" />
              <div className="flex-1">
                <div className="text-xs font-medium">随机打乱顺序</div>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  降低位置记忆的影响
                </div>
              </div>
              <span
                className={cn(
                  "relative h-5 w-9 rounded-full bg-muted transition",
                  shuffle && "bg-primary",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform",
                    shuffle && "translate-x-4",
                  )}
                />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setWrongFirst((value) => !value)}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 text-left",
                wrongFirst && "border-primary/30 bg-primary/[0.035]",
              )}
            >
              <RotateCcw className="size-4 text-primary" />
              <div className="flex-1">
                <div className="text-xs font-medium">错题优先</div>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  先处理历史答错题目
                </div>
              </div>
              <span
                className={cn(
                  "relative h-5 w-9 rounded-full bg-muted transition",
                  wrongFirst && "bg-primary",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform",
                    wrongFirst && "translate-x-4",
                  )}
                />
              </span>
            </button>
          </div>
          <label className="mt-5 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
            />
            独立打乱选择题选项（答案同步映射）
          </label>
          {questions.length === 0 ? (
            <div className="mt-7 rounded-xl border border-dashed p-6 text-center">
              <p className="text-xs text-muted-foreground">
                这个项目还没有可练习的明细题
              </p>
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => navigate(`/banks/${bankId}/import`)}
              >
                <Upload />
                先导入题目
              </Button>
            </div>
          ) : (
            <Button
              size="lg"
              className="mt-7 w-full"
              disabled={busy}
              onClick={() => void start()}
            >
              <Play />
              开始抽题练习
            </Button>
          )}
        </CardContent>
      </Card>
      <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
        <Settings2 className="size-3.5" />
        题目与选项乱序、自动判题和错题阈值可在全局设置中调整
      </div>
    </div>
  );
}
