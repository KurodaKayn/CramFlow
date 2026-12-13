import {
  ArrowRight,
  BookOpenCheck,
  CircleAlert,
  Clock3,
  Play,
  Target,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  PageHeader,
  ProgressBar,
  SectionTitle,
  StatCard,
} from "@/components/shared";
import { dateKey } from "@/model/planning";
import { useAppStore, usePlan } from "@/model/store";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";

export function BankOverviewPage() {
  const { bankId } = useParams();
  const navigate = useNavigate();
  const bank = useAppStore((state) =>
    state.banks.find((item) => item.id === bankId),
  );
  const allQuestions = useAppStore((state) => state.questions);
  const questions = allQuestions.filter(
    (question) => question.bankId === bankId,
  );
  const progress = usePlan()[0].projects.find((p) => p.id === bankId);
  const ids = new Set(questions.map((q) => q.id));
  const last = useAppStore((s) => s.activity)
    .filter((r) => ids.has(r.id))
    .map((r) => dateKey(new Date(r.at)))
    .sort()
    .pop();
  const [response, setResponse] = useState<{
    date: string;
    bankId: string;
    currentRetention: number;
    examRetention: number;
    studied: number;
    unstudied: number;
    mastered: number;
    highRisk: number;
  } | null>(null);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [at, setAt] = useState(today);
  const memory =
    response?.date === at && response.bankId === bankId ? response : null;
  const [error, setError] = useState("");
  useEffect(() => {
    if (!bankId || !at) return;
    let active = true;
    async function load() {
      try {
        const result = await api<NonNullable<typeof response>>(
          `/projects/${bankId}/memory?at=${at}`,
        );
        if (active) {
          setResponse({ ...result, date: at, bankId: bankId! });
          setError("");
        }
      } catch (failure) {
        if (active) setError((failure as Error).message);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [bankId, at]);
  const examDate = bank?.examDate?.match(/^\d{4}-\d{2}-\d{2}$/)
    ? bank.examDate
    : "";
  const trendData = useMemo(
    () =>
      memory
        ? [
            {
              day: at,
              score: memory.currentRetention,
              retention: memory.currentRetention,
            },
            ...(examDate ? [{ day: "考期", score: memory.examRetention }] : []),
          ]
        : [],
    [memory, at, examDate],
  );
  if (!bank) return null;

  return (
    <div>
      <PageHeader
        title="项目概览"
        description="只看这个项目的内容与记忆状态；每日学习安排请在复习规划中统一管理。"
        actions={
          <Button
            variant="outline"
            onClick={() => navigate(`/banks/${bank.id}/practice`)}
          >
            <Play />
            快速抽 10 题
          </Button>
        }
      />
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={examDate ? "考期预期得分" : "当前预期得分"}
          value={bank.predictedScore}
          suffix="分"
          note={`目标 ${bank.targetScore} 分 · 差距 ${Math.max(0, bank.targetScore - bank.predictedScore).toFixed(1)} 分`}
          icon={Target}
          trend="up"
        />
        <StatCard
          label="题目总量"
          value={bank.questionCount}
          suffix="题"
          note={`已稳固掌握 ${bank.mastered} 题`}
          icon={BookOpenCheck}
          accent="#8b8172"
        />
        <StatCard
          label="高危遗忘"
          value={bank.highRisk}
          suffix="题"
          note="建议在未来 24 小时内复习"
          icon={CircleAlert}
          accent="#ce7656"
        />
        <StatCard
          label="最近学习"
          value={last ?? "未练习"}
          note={`今日已练 ${progress?.completed ?? 0} · 待练 ${progress?.remaining ?? 0} 题`}
          icon={Clock3}
          accent="#d18b38"
        />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <Card className="border-0 ring-border/80">
          <CardContent className="p-5 md:p-6">
            <SectionTitle
              title="记忆保留预测"
              description="所选日期与考期的等权保留率（假设不再复习）"
              action={<Badge variant="secondary">FSRS</Badge>}
            />
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendData}
                  margin={{ top: 10, right: 12, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="bankScore" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0"
                        stopColor={bank.color}
                        stopOpacity={0.24}
                      />
                      <stop
                        offset="1"
                        stopColor={bank.color}
                        stopOpacity={0.01}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--border)"
                    strokeDasharray="3 5"
                  />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="预期得分"
                    stroke={bank.color}
                    strokeWidth={2.5}
                    fill="url(#bankScore)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 ring-border/80">
          <CardContent className="p-5 md:p-6">
            <SectionTitle title="掌握情况" description="根据练习情况自动更新" />
            <div className="mb-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-muted/60 p-3">
                <div className="text-muted-foreground">所选日期保留率</div>
                <strong className="mt-1 block text-lg">
                  {memory?.currentRetention ?? "—"}%
                </strong>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <div className="text-muted-foreground">考期保留率</div>
                <strong className="mt-1 block text-lg">
                  {examDate ? `${memory?.examRetention ?? "—"}%` : "未设置"}
                </strong>
              </div>
            </div>
            <div className="mb-5 space-y-2 text-xs">
              <label className="flex items-center justify-between gap-3">
                <span>预测日期</span>
                <Input
                  type="date"
                  min={today}
                  value={at}
                  onChange={(event) => setAt(event.target.value)}
                  className="h-8 w-36"
                />
              </label>
              <input
                aria-label="预测日期滑块"
                type="range"
                min={0}
                max={Math.max(
                  90,
                  Math.ceil(
                    (new Date(at || today).getTime() -
                      new Date(today).getTime()) /
                      86400000,
                  ),
                  Math.ceil(
                    (new Date(examDate || today).getTime() -
                      new Date(today).getTime()) /
                      86400000,
                  ),
                )}
                value={Math.max(
                  0,
                  Math.round(
                    (new Date(at).getTime() - new Date(today).getTime()) /
                      86400000,
                  ),
                )}
                onChange={(event) =>
                  setAt(
                    new Date(
                      new Date(today).getTime() +
                        Number(event.target.value) * 86400000,
                    )
                      .toISOString()
                      .slice(0, 10),
                  )
                }
                className="w-full accent-primary"
              />
              <div className="text-muted-foreground">
                已练 {memory?.studied ?? 0} 题 · 未练{" "}
                {memory?.unstudied ?? questions.length} 题
                {examDate ? ` · 考试日 ${examDate}` : " · 尚未设置考期"}
              </div>
            </div>
            <div className="space-y-5">
              {[
                {
                  label: "稳固掌握",
                  value: memory?.mastered ?? 0,
                  color: "#6e675a",
                },
                {
                  label: "临界巩固",
                  value: Math.max(
                    0,
                    (memory?.studied ?? 0) -
                      (memory?.mastered ?? 0) -
                      (memory?.highRisk ?? 0),
                  ),
                  color: "#d18b38",
                },
                {
                  label: "高危遗忘",
                  value: memory?.highRisk ?? 0,
                  color: "#ce7656",
                },
                {
                  label: "尚未练习",
                  value: memory?.unstudied ?? questions.length,
                  color: "#8b8172",
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <span
                        className="size-2 rounded-full"
                        style={{ background: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-medium">{item.value} 题</span>
                  </div>
                  <ProgressBar
                    value={
                      bank.questionCount
                        ? (item.value / bank.questionCount) * 100
                        : 0
                    }
                    color={item.color}
                  />
                </div>
              ))}
            </div>
            <div className="mt-7 rounded-xl bg-muted/60 p-4 text-xs leading-6 text-muted-foreground">
              预测假设此后不再复习，按全部题目等权计算，未练习题记为零。预测不是实际考试分数保证。
            </div>
            <Button className="mt-4 w-full" onClick={() => navigate("/today")}>
              进入今日推荐队列
              <ArrowRight />
            </Button>
          </CardContent>
        </Card>
      </div>
      <Card className="mt-5 border-0 ring-border/80">
        <CardContent className="p-5 md:p-6">
          <SectionTitle
            title="需要关注的题目"
            description="优先展示高风险与最近答错的题目"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/banks/${bank.id}/questions`)}
              >
                管理全部题目
              </Button>
            }
          />
          <div className="space-y-2">
            {questions.slice(0, 4).map((question) => (
              <button
                type="button"
                key={question.id}
                onClick={() => navigate(`/banks/${bank.id}/questions`)}
                className="flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition hover:border-primary/25"
              >
                <Badge variant="secondary">{question.type}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">
                    {question.stem}
                  </div>
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    {question.tags.join(" · ")}
                  </div>
                </div>
                <Badge
                  variant={
                    question.status === "高危" ? "destructive" : "outline"
                  }
                >
                  {question.status}
                </Badge>
                <ArrowRight className="size-3.5 text-muted-foreground" />
              </button>
            ))}
            {questions.length === 0 && (
              <div className="rounded-xl border border-dashed py-10 text-center text-xs text-muted-foreground">
                这个项目还没有题目
                <Button
                  variant="link"
                  onClick={() => navigate(`/banks/${bank.id}/import`)}
                >
                  <Upload />
                  立即导入
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
