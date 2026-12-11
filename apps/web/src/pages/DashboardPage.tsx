import { useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  Flame,
  ListChecks,
  MoreHorizontal,
  Play,
  Target,
  TrendingUp,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  BankMark,
  PageHeader,
  ProgressBar,
  ScoreRing,
  SectionTitle,
  StatCard,
} from "@/components/shared";
import { activityTrend, scoreTrend } from "@/model/mock-data";
import { useAppStore } from "@/model/store";

const chartTooltip = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: "12px",
  color: "var(--foreground)",
  fontSize: "12px",
  boxShadow: "0 4px 16px rgba(50,42,28,.06)",
};

export function DashboardPage() {
  const navigate = useNavigate();
  const banks = useAppStore((state) => state.banks);
  const [chartRange, setChartRange] = useState<"7d" | "30d">("7d");
  const totalToday = banks.reduce((sum, bank) => sum + bank.todayTotal, 0);
  const doneToday = banks.reduce((sum, bank) => sum + bank.todayDone, 0);
  const highRisk = banks.reduce((sum, bank) => sum + bank.highRisk, 0);

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Friday · 11 December"
        title="早上好，Kuro"
        description="今天也只需要专注眼前这一小步。完成今日队列，预计总分还能再提升 4.4 分。"
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/plan")}>
              <CalendarClock />
              管理规划
            </Button>
            <Button onClick={() => navigate("/today")}>
              <Play />
              开始今日练习
            </Button>
          </>
        }
      />

      <div className="grid border-y sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="综合预期得分"
          value="82.4"
          suffix="分"
          note="较上周提升 6.8 分"
          icon={Target}
          trend="up"
          accent="#9a7448"
        />
        <StatCard
          label="最近考试倒计时"
          value="14"
          suffix="天"
          note="计算机网络 · 12 月 25 日"
          icon={CalendarClock}
          accent="#8b8172"
        />
        <StatCard
          label="今日待刷任务"
          value={totalToday - doneToday}
          suffix="题"
          note={`已完成 ${doneToday} / ${totalToday} 题`}
          icon={ListChecks}
          accent="#d18b38"
        />
        <StatCard
          label="高危遗忘题"
          value={highRisk}
          suffix="题"
          note="过去 24 小时新增 7 题"
          icon={CircleAlert}
          trend="down"
          accent="#ce6d4b"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
        <Card className="border-0 bg-transparent">
          <CardContent className="p-5 md:p-6">
            <SectionTitle
              title="预期得分趋势"
              description="按当前记忆状态推算到各自考试日的得分"
              action={
                <div className="flex rounded-lg bg-muted p-0.5">
                  <button
                    type="button"
                    onClick={() => setChartRange("7d")}
                    className={`rounded-md px-2.5 py-1 text-[11px] ${chartRange === "7d" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    近 7 天
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartRange("30d")}
                    className={`rounded-md px-2.5 py-1 text-[11px] ${chartRange === "30d" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    近 30 天
                  </button>
                </div>
              }
            />
            <div className="mb-3 flex flex-wrap items-center gap-5 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded bg-primary" />
                当前预测
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 border-t-2 border-dashed border-[#d18b38]" />
                完成计划后
              </span>
              <span className="ml-auto flex items-center gap-1 text-primary">
                <TrendingUp className="size-3.5" />
                保持这个节奏
              </span>
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={scoreTrend}
                  margin={{ top: 10, right: 12, bottom: 0, left: -22 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--border)"
                    strokeDasharray="3 5"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis domain={[60, 95]} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={chartTooltip}
                    cursor={{ stroke: "var(--border)" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="当前预测"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "var(--card)", strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="completed"
                    name="完成计划后"
                    stroke="#d18b38"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-0 bg-[#eee8db]">
          <CardContent className="relative flex h-full flex-col p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">今日学习计划</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  12 月 11 日 · 预计 32 分钟
                </div>
              </div>
              <Badge className="bg-white/45 text-muted-foreground">
                进行中
              </Badge>
            </div>
            <div className="mt-5 flex items-center gap-5">
              <ScoreRing
                value={Math.round((doneToday / totalToday) * 100)}
                size={104}
                stroke={8}
                label="今日完成"
              />
              <div>
                <div className="font-heading text-3xl font-medium tracking-[-0.04em]">
                  {totalToday - doneToday}
                  <span className="ml-1 text-sm font-normal text-muted-foreground">
                    题待完成
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-[#806136]">
                  <TrendingUp className="size-3.5" />
                  完成预计再提升 4.4 分
                </div>
              </div>
            </div>
            <div className="mt-5 space-y-2 border-t border-[#d8cfbc] pt-4">
              {banks.map((bank) => (
                <button
                  type="button"
                  key={bank.id}
                  onClick={() => navigate(`/banks/${bank.id}`)}
                  className="flex w-full items-center gap-3 rounded-md px-1 py-1 text-left transition-colors hover:bg-white/35"
                >
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: bank.color }}
                  />
                  <span className="text-xs text-foreground/75">
                    {bank.name}
                  </span>
                  <span className="ml-auto text-[11px] text-muted-foreground">
                    {bank.todayDone}/{bank.todayTotal}
                  </span>
                </button>
              ))}
            </div>
            <Button
              className="mt-auto w-full"
              onClick={() => navigate("/today")}
            >
              继续今日练习
              <ArrowRight />
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
        <Card className="border-0 bg-transparent">
          <CardContent className="p-5 md:p-6">
            <SectionTitle
              title="复习项目"
              description="各项目预期得分与今日进度"
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/banks")}
                >
                  全部项目
                  <ChevronRight />
                </Button>
              }
            />
            <div className="space-y-3">
              {banks.map((bank) => (
                <button
                  type="button"
                  key={bank.id}
                  onClick={() => navigate(`/banks/${bank.id}`)}
                  className="group flex w-full flex-col gap-4 border-b px-1 py-4 text-left transition-colors last:border-b-0 hover:bg-muted/35 sm:flex-row sm:items-center"
                >
                  <BankMark name={bank.name} color={bank.color} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{bank.name}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {bank.code}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {bank.questionCount} 道题 · 目标 {bank.targetScore} 分
                    </div>
                  </div>
                  <div className="min-w-32 flex-1">
                    <div className="mb-2 flex justify-between text-[11px]">
                      <span className="text-muted-foreground">今日进度</span>
                      <span>
                        {bank.todayDone}/{bank.todayTotal}
                      </span>
                    </div>
                    <ProgressBar
                      value={(bank.todayDone / bank.todayTotal) * 100}
                      color={bank.color}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:block sm:text-right">
                    <div>
                      <div className="font-heading text-xl font-semibold">
                        {bank.predictedScore}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        预期得分
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1 sm:hidden" />
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 bg-transparent">
          <CardContent className="p-5 md:p-6">
            <SectionTitle
              title="记忆状态分布"
              description="全部 768 道题的实时掌握情况"
              action={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="查看项目记忆状态"
                  onClick={() => navigate("/banks")}
                >
                  <MoreHorizontal />
                </Button>
              }
            />
            <div className="mt-6 flex h-1.5 overflow-hidden rounded-full">
              <div className="bg-primary" style={{ width: "64%" }} />
              <div className="bg-[#d6a34d]" style={{ width: "25%" }} />
              <div className="bg-[#ce7656]" style={{ width: "11%" }} />
            </div>
            <div className="mt-6 space-y-5">
              {[
                {
                  label: "稳固掌握",
                  count: 495,
                  percent: 64,
                  color: "#6e675a",
                  note: "按计划复习即可",
                },
                {
                  label: "临界巩固",
                  count: 192,
                  percent: 25,
                  color: "#d6a34d",
                  note: "未来 3 天需要回顾",
                },
                {
                  label: "高危遗忘",
                  count: 81,
                  percent: 11,
                  color: "#ce7656",
                  note: "建议今天优先处理",
                },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ backgroundColor: item.color }}
                  />
                  <div className="flex-1">
                    <div className="text-xs font-medium">{item.label}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      {item.note}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">{item.count}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {item.percent}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => navigate("/today")}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#ce7656]/[0.08] px-3 py-3 text-xs font-medium text-[#b65c3e] transition hover:bg-[#ce7656]/[0.13]"
            >
              <Flame className="size-4" />
              优先消除高危遗忘题
              <ArrowRight className="size-3.5" />
            </button>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-5 border-0 bg-transparent">
        <CardContent className="p-5 md:p-6">
          <SectionTitle
            title="学习活动"
            description="过去 7 天共练习 298 道题，投入 5 小时 42 分钟"
            action={
              <Badge variant="secondary" className="gap-1">
                <CheckCircle2 />
                连续学习 6 天
              </Badge>
            }
          />
          <div className="grid items-end gap-6 lg:grid-cols-[1fr_240px]">
            <div className="h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={activityTrend}
                  margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="activityFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--primary)"
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--primary)"
                        stopOpacity={0.01}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--border)"
                    strokeDasharray="3 5"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={chartTooltip} />
                  <Area
                    type="monotone"
                    dataKey="questions"
                    name="练习题目"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill="url(#activityFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
              <div className="border-l pl-4">
                <BookOpenCheck className="size-4 text-primary" />
                <div className="mt-2 text-lg font-semibold">298</div>
                <div className="text-[10px] text-muted-foreground">
                  本周练习
                </div>
              </div>
              <div className="border-l pl-4">
                <Clock3 className="size-4 text-[#d18b38]" />
                <div className="mt-2 text-lg font-semibold">
                  342<span className="text-xs font-normal"> min</span>
                </div>
                <div className="text-[10px] text-muted-foreground">
                  专注时长
                </div>
              </div>
              <div className="border-l pl-4">
                <Target className="size-4 text-[#8b8172]" />
                <div className="mt-2 text-lg font-semibold">81%</div>
                <div className="text-[10px] text-muted-foreground">
                  本周正确率
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
