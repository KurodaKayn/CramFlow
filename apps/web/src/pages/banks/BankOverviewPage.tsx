import {
  ArrowRight,
  BookOpenCheck,
  CircleAlert,
  Clock3,
  Play,
  Target,
  Upload,
} from "lucide-react";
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
import { useAppStore } from "@/model/store";

const trend = [
  { day: "12/05", score: 72, retention: 68 },
  { day: "12/06", score: 74, retention: 71 },
  { day: "12/07", score: 75.5, retention: 74 },
  { day: "12/08", score: 78, retention: 76 },
  { day: "12/09", score: 80.2, retention: 79 },
  { day: "12/10", score: 82.1, retention: 82 },
  { day: "今天", score: 86.4, retention: 85 },
];

export function BankOverviewPage() {
  const { bankId } = useParams();
  const navigate = useNavigate();
  const bank = useAppStore((state) =>
    state.banks.find((item) => item.id === bankId),
  );
  const questions = useAppStore((state) =>
    state.questions.filter((question) => question.bankId === bankId),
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
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="当前预期得分"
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
          value={bank.lastStudy.split(" ")[0] ?? "今天"}
          note={`今日已练 ${bank.todayDone} / ${bank.todayTotal} 题`}
          icon={Clock3}
          accent="#d18b38"
        />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <Card className="border-0 ring-border/80">
          <CardContent className="p-5 md:p-6">
            <SectionTitle
              title="项目学习趋势"
              description="预期得分与掌握程度变化"
              action={<Badge variant="secondary">近 7 天</Badge>}
            />
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trend}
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
                  <YAxis domain={[50, 100]} axisLine={false} tickLine={false} />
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
                  <Area
                    type="monotone"
                    dataKey="retention"
                    name="掌握程度"
                    stroke="#d18b38"
                    strokeDasharray="4 4"
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 ring-border/80">
          <CardContent className="p-5 md:p-6">
            <SectionTitle title="掌握情况" description="根据练习情况自动更新" />
            <div className="space-y-5">
              {[
                { label: "稳固掌握", value: bank.mastered, color: "#6e675a" },
                {
                  label: "临界巩固",
                  value: Math.max(
                    0,
                    bank.questionCount - bank.mastered - bank.highRisk,
                  ),
                  color: "#d18b38",
                },
                { label: "高危遗忘", value: bank.highRisk, color: "#ce7656" },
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
              如果完成今日{" "}
              <strong className="text-foreground">
                {bank.todayTotal - bank.todayDone} 道
              </strong>
              推荐题，预计这个项目在考试日的得分可提升{" "}
              <strong className="text-primary">2.1 分</strong>。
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
