import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  GripVertical,
  Minus,
  Plus,
  RefreshCw,
  Settings2,
  Target,
  Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader, ProgressBar } from "@/components/shared";
import type { PlanDay, PlanTask } from "@/model/mock-data";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

function getDayStatus(day: PlanDay) {
  if (day.completed === day.total) return "已完成";
  if (day.completed > 0) return "进行中";
  return "待执行";
}

const forecastData = [
  { day: "今天", without: 82.4, withPlan: 86.8 },
  { day: "+3 天", without: 77.2, withPlan: 88.1 },
  { day: "+6 天", without: 72.8, withPlan: 89.3 },
  { day: "+9 天", without: 68.1, withPlan: 90.2 },
  { day: "考试日", without: 61.4, withPlan: 91.5 },
];

export function PlanPage() {
  const navigate = useNavigate();
  const banks = useAppStore((state) => state.banks);
  const planDays = useAppStore((state) => state.planDays);
  const setPlanDays = useAppStore((state) => state.setPlanDays);
  const dailyMinutes = useAppStore((state) => state.dailyMinutes);
  const setDailyMinutes = useAppStore((state) => state.setDailyMinutes);
  const targetScore = useAppStore((state) => state.targetScore);
  const setTargetScore = useAppStore((state) => state.setTargetScore);
  const [selectedId, setSelectedId] = useState("d11");
  const [view, setView] = useState<"day" | "week">("day");
  const [showSettings, setShowSettings] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState("");
  const [selectedBanks, setSelectedBanks] = useState(
    banks.map((bank) => bank.id),
  );
  const [newTask, setNewTask] = useState({
    title: "",
    bankId: banks[0]?.id ?? "",
    count: 10,
    minutes: 15,
  });
  const selectedDay =
    planDays.find((day) => day.id === selectedId) ?? planDays[2];
  const expectedScore = useMemo(
    () =>
      Math.min(
        96,
        76 + dailyMinutes * 0.23 + selectedBanks.length * 0.4,
      ).toFixed(1),
    [dailyMinutes, selectedBanks],
  );

  const updateDay = (updater: (day: PlanDay) => PlanDay) => {
    setPlanDays(
      planDays.map((day) => (day.id === selectedDay.id ? updater(day) : day)),
    );
  };

  const toggleTask = (taskId: string) => {
    updateDay((day) => {
      const tasks = day.tasks.map((task) =>
        task.id === taskId ? { ...task, done: !task.done } : task,
      );
      const completed = tasks
        .filter((task) => task.done)
        .reduce((sum, task) => sum + task.count, 0);
      return { ...day, tasks, completed };
    });
  };

  const adjustCount = (taskId: string, delta: number) => {
    updateDay((day) => {
      const oldTask = day.tasks.find((task) => task.id === taskId);
      if (!oldTask) return day;
      const nextCount = Math.max(2, oldTask.count + delta);
      return {
        ...day,
        total: day.total + nextCount - oldTask.count,
        tasks: day.tasks.map((task) =>
          task.id === taskId ? { ...task, count: nextCount } : task,
        ),
      };
    });
  };

  const removeTask = (taskId: string) => {
    updateDay((day) => {
      const task = day.tasks.find((item) => item.id === taskId);
      return {
        ...day,
        total: day.total - (task?.count ?? 0),
        tasks: day.tasks.filter((item) => item.id !== taskId),
      };
    });
  };

  const generateForDay = () => {
    const source = planDays.find((day) => day.id === "d11")!;
    const tasks = source.tasks.map((task) => ({
      ...task,
      id: `${selectedDay.id}-${task.id}`,
      done: false,
    }));
    updateDay((day) => ({
      ...day,
      tasks,
      total: tasks.reduce((sum, task) => sum + task.count, 0),
      completed: 0,
    }));
    setNotice(`${selectedDay.month} 月 ${selectedDay.day} 日的推荐任务已生成`);
  };

  const regenerate = () => {
    setGenerating(true);
    window.setTimeout(() => {
      setGenerating(false);
      setNotice("已根据最新记忆状态重新计算未来 7 天任务");
    }, 700);
  };

  const addTask = () => {
    if (!newTask.title.trim()) return;
    const task: PlanTask = {
      id: `custom-${Date.now()}`,
      bankId: newTask.bankId,
      title: newTask.title,
      count: newTask.count,
      minutes: newTask.minutes,
      kind: "新题学习",
      reason: "由你手动添加",
      done: false,
    };
    updateDay((day) => ({
      ...day,
      tasks: [...day.tasks, task],
      total: day.total + task.count,
    }));
    setNewTask({
      title: "",
      bankId: banks[0]?.id ?? "",
      count: 10,
      minutes: 15,
    });
    setAddOpen(false);
  };

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Final sprint · 2026 冬季"
        title="期末冲刺规划"
        description="把考试目标拆成每天可以完成的任务。项目提供题目，规划负责安排时间。"
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => setShowSettings((value) => !value)}
            >
              <Settings2 />
              {showSettings ? "收起设置" : "规划设置"}
            </Button>
            <Button onClick={regenerate} disabled={generating}>
              <RefreshCw className={generating ? "animate-spin" : undefined} />
              {generating ? "正在计算…" : "重新生成规划"}
            </Button>
          </>
        }
      />
      {notice && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-3 text-xs text-primary">
          <CheckCircle2 className="size-4" />
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            className="ml-auto"
          >
            关闭
          </button>
        </div>
      )}

      <div className="mb-5 grid border-y sm:grid-cols-3">
        <Card className="border-0 bg-transparent">
          <CardContent className="flex items-center gap-4 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarDays className="size-5" />
            </span>
            <div>
              <div className="text-xs text-muted-foreground">距离最近考试</div>
              <div className="mt-1 text-xl font-semibold">
                14{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  天
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 bg-transparent">
          <CardContent className="flex items-center gap-4 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#d18b38]/10 text-[#b9782e]">
              <Clock3 className="size-5" />
            </span>
            <div>
              <div className="text-xs text-muted-foreground">每日投入</div>
              <div className="mt-1 text-xl font-semibold">
                {dailyMinutes}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  分钟
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 bg-transparent">
          <CardContent className="flex items-center gap-4 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#8b8172]/10 text-[#8b8172]">
              <Target className="size-5" />
            </span>
            <div>
              <div className="text-xs text-muted-foreground">
                执行后预期得分
              </div>
              <div className="mt-1 text-xl font-semibold text-primary">
                {expectedScore}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  分
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 bg-transparent">
        <CardContent className="p-4 md:p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="上一周"
                onClick={() => setNotice("已是演示数据的最早一周")}
              >
                <ChevronLeft />
              </Button>
              <div className="text-sm font-semibold">
                12 月 9 日 — 12 月 15 日
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="下一周"
                onClick={() => setNotice("下一周将在完成本周后自动生成")}
              >
                <ChevronRight />
              </Button>
            </div>
            <div className="flex rounded-lg bg-muted p-0.5">
              <button
                type="button"
                onClick={() => setView("day")}
                className={cn(
                  "rounded-md px-3 py-1 text-[11px]",
                  view === "day"
                    ? "bg-card shadow-sm"
                    : "text-muted-foreground",
                )}
              >
                日视图
              </button>
              <button
                type="button"
                onClick={() => setView("week")}
                className={cn(
                  "rounded-md px-3 py-1 text-[11px]",
                  view === "week"
                    ? "bg-card shadow-sm"
                    : "text-muted-foreground",
                )}
              >
                周视图
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5 md:gap-3">
            {planDays.map((day) => {
              const active = day.id === selectedDay.id;
              const percent = day.total
                ? Math.round((day.completed / day.total) * 100)
                : 0;
              return (
                <button
                  type="button"
                  key={day.id}
                  onClick={() => {
                    setSelectedId(day.id);
                    setView("day");
                  }}
                  className={cn(
                    "relative min-w-0 rounded-xl border p-2 text-center transition-all hover:border-primary/35 md:p-3",
                    active &&
                      "border-primary bg-primary/[0.06] ring-1 ring-primary/15",
                    day.id === "d11" && !active && "bg-muted/50",
                  )}
                >
                  <div
                    className={cn(
                      "truncate text-[10px] text-muted-foreground",
                      active && "text-primary",
                    )}
                  >
                    {day.weekday}
                  </div>
                  <div className="mt-1 font-heading text-lg font-semibold md:text-xl">
                    {day.day}
                  </div>
                  <div className="mt-2 hidden h-1 overflow-hidden rounded-full bg-muted sm:block">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <div className="mt-1.5 truncate text-[9px] text-muted-foreground md:text-[10px]">
                    {day.completed}/{day.total} 题
                  </div>
                  {day.id === "d11" && (
                    <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div
        className={cn(
          "mt-5 grid items-start gap-5",
          showSettings
            ? "xl:grid-cols-[minmax(0,1.55fr)_360px]"
            : "grid-cols-1",
        )}
      >
        {view === "week" ? (
          <Card className="border-0 bg-transparent">
            <CardContent className="p-5 md:p-6">
              <div className="mb-5">
                <h2 className="text-sm font-semibold">本周任务负荷</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  点击任意一天可查看和调整具体任务
                </p>
              </div>
              <div className="space-y-2">
                {planDays.map((day) => (
                  <button
                    type="button"
                    key={day.id}
                    onClick={() => {
                      setSelectedId(day.id);
                      setView("day");
                    }}
                    className="grid w-full grid-cols-[70px_1fr_70px] items-center gap-3 rounded-xl border p-3 text-left hover:border-primary/30 md:grid-cols-[100px_1fr_100px_80px]"
                  >
                    <div>
                      <div className="text-xs font-medium">{day.weekday}</div>
                      <div className="mt-0.5 text-[10px] text-muted-foreground">
                        12/{day.day}
                      </div>
                    </div>
                    <div>
                      <ProgressBar
                        value={
                          day.total ? (day.completed / day.total) * 100 : 0
                        }
                      />
                      <div className="mt-1.5 text-[10px] text-muted-foreground">
                        {day.total} 道题 · {day.minutes} 分钟
                      </div>
                    </div>
                    <Badge variant="secondary" className="justify-self-end">
                      {getDayStatus(day)}
                    </Badge>
                    <ChevronRight className="hidden size-4 justify-self-end text-muted-foreground md:block" />
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-0 bg-transparent">
            <CardContent className="p-5 md:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">
                    {selectedDay.month} 月 {selectedDay.day} 日 ·{" "}
                    {selectedDay.weekday}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedDay.total} 道题 · 预计 {selectedDay.minutes} 分钟 ·
                    完成 {selectedDay.completed} 题
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAddOpen(true)}
                >
                  <Plus />
                  添加任务
                </Button>
              </div>
              {selectedDay.tasks.length === 0 ? (
                <div className="rounded-2xl border border-dashed py-14 text-center">
                  <CalendarDays className="mx-auto size-7 text-muted-foreground" />
                  <h3 className="mt-3 text-sm font-semibold">
                    这一天还没有具体任务
                  </h3>
                  <p className="mt-2 text-xs text-muted-foreground">
                    根据多个项目的记忆状态，自动生成高性价比练习。
                  </p>
                  <Button className="mt-5" onClick={generateForDay}>
                    <Plus />
                    生成当日任务
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedDay.tasks.map((task, index) => {
                    const bank = banks.find((item) => item.id === task.bankId);
                    return (
                      <div
                        key={task.id}
                        className={cn(
                          "group rounded-2xl border p-4 transition-colors",
                          task.done && "bg-muted/40 opacity-65",
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <GripVertical className="mt-1 hidden size-4 text-muted-foreground/40 sm:block" />
                          <button
                            type="button"
                            onClick={() => toggleTask(task.id)}
                            className="mt-0.5 shrink-0"
                            aria-label={task.done ? "标为未完成" : "标为完成"}
                          >
                            {task.done ? (
                              <CheckCircle2 className="size-5 text-primary" />
                            ) : (
                              <Circle className="size-5 text-muted-foreground" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "text-sm font-semibold",
                                  task.done && "line-through",
                                )}
                              >
                                {task.title}
                              </span>
                              <Badge variant="outline">{task.kind}</Badge>
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              {bank?.name ?? "自定义任务"} · 约 {task.minutes}{" "}
                              分钟
                            </div>
                            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-primary">
                              <Target className="size-3" />
                              {task.reason}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 rounded-lg border bg-background p-0.5">
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => adjustCount(task.id, -2)}
                              aria-label="减少题量"
                            >
                              <Minus />
                            </Button>
                            <span className="w-10 text-center text-xs font-medium">
                              {task.count} 题
                            </span>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => adjustCount(task.id, 2)}
                              aria-label="增加题量"
                            >
                              <Plus />
                            </Button>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => removeTask(task.id)}
                            aria-label="删除任务"
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                        {index === 0 && selectedDay.id === "d11" && (
                          <div className="mt-3 ml-8 rounded-lg bg-primary/[0.05] px-3 py-2 text-[10px] text-primary">
                            推荐下一步：从这里开始，队列会自动衔接其余任务。
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {selectedDay.id === "d11" && (
                    <Button
                      className="mt-2 w-full"
                      onClick={() => navigate("/today")}
                    >
                      进入今日练习
                      <ArrowRight />
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {showSettings && (
          <div className="space-y-5">
            <Card className="border-0 bg-transparent">
              <CardContent className="p-5 md:p-6">
                <div className="flex items-center gap-2">
                  <Settings2 className="size-4 text-primary" />
                  <h2 className="text-sm font-semibold">规划设置</h2>
                </div>
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">每日可投入时间</span>
                    <span className="text-primary">{dailyMinutes} 分钟</span>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="120"
                    step="5"
                    value={dailyMinutes}
                    onChange={(event) =>
                      setDailyMinutes(Number(event.target.value))
                    }
                    className="mt-3 w-full accent-[var(--primary)]"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                    <span>15 分钟</span>
                    <span>120 分钟</span>
                  </div>
                </div>
                <div className="mt-6">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">综合目标分数</span>
                    <span className="text-primary">{targetScore} 分</span>
                  </div>
                  <input
                    type="range"
                    min="60"
                    max="100"
                    value={targetScore}
                    onChange={(event) =>
                      setTargetScore(Number(event.target.value))
                    }
                    className="mt-3 w-full accent-[var(--primary)]"
                  />
                </div>
                <div className="mt-6">
                  <div className="mb-3 text-xs font-medium">参与规划的项目</div>
                  <div className="space-y-2">
                    {banks.map((bank) => {
                      const checked = selectedBanks.includes(bank.id);
                      return (
                        <button
                          type="button"
                          key={bank.id}
                          onClick={() =>
                            setSelectedBanks((previous) =>
                              checked
                                ? previous.filter((id) => id !== bank.id)
                                : [...previous, bank.id],
                            )
                          }
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition",
                            checked && "border-primary/30 bg-primary/[0.04]",
                          )}
                        >
                          <span
                            className="size-2.5 rounded-full"
                            style={{ backgroundColor: bank.color }}
                          />
                          <span className="flex-1 text-xs">{bank.name}</span>
                          <span
                            className={cn(
                              "flex size-4 items-center justify-center rounded border",
                              checked &&
                                "border-primary bg-primary text-primary-foreground",
                            )}
                          >
                            {checked && <Check className="size-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Button
                  className="mt-5 w-full"
                  onClick={() =>
                    setNotice("规划设置已保存，今日队列已同步更新（Mock）")
                  }
                >
                  保存并应用设置
                </Button>
              </CardContent>
            </Card>
            <Card className="border-0 bg-transparent">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold">遗忘趋势预览</h2>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      执行计划 vs. 停止复习
                    </p>
                  </div>
                  <Badge variant="secondary">Mock</Badge>
                </div>
                <div className="mt-4 h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={forecastData}
                      margin={{ top: 5, right: 0, left: -28, bottom: 0 }}
                    >
                      <XAxis dataKey="day" axisLine={false} tickLine={false} />
                      <YAxis
                        domain={[50, 100]}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--popover)",
                          border: "1px solid var(--border)",
                          borderRadius: 10,
                          fontSize: 11,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="withPlan"
                        name="执行计划"
                        stroke="var(--primary)"
                        fill="var(--primary)"
                        fillOpacity={0.1}
                      />
                      <Area
                        type="monotone"
                        dataKey="without"
                        name="停止复习"
                        stroke="#ce7656"
                        strokeDasharray="4 4"
                        fill="transparent"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>添加自定义任务</DialogTitle>
            <DialogDescription>
              任务将加入 {selectedDay.month} 月 {selectedDay.day}{" "}
              日，不影响其他日期。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                任务名称
              </label>
              <Input
                value={newTask.title}
                onChange={(event) =>
                  setNewTask({ ...newTask, title: event.target.value })
                }
                placeholder="例如：网络层专项复习"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                关联项目
              </label>
              <select
                value={newTask.bankId}
                onChange={(event) =>
                  setNewTask({ ...newTask, bankId: event.target.value })
                }
                className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
              >
                {banks.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  题目数量
                </label>
                <Input
                  type="number"
                  min="1"
                  value={newTask.count}
                  onChange={(event) =>
                    setNewTask({
                      ...newTask,
                      count: Number(event.target.value),
                    })
                  }
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  预计分钟
                </label>
                <Input
                  type="number"
                  min="5"
                  value={newTask.minutes}
                  onChange={(event) =>
                    setNewTask({
                      ...newTask,
                      minutes: Number(event.target.value),
                    })
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              取消
            </Button>
            <Button onClick={addTask} disabled={!newTask.title.trim()}>
              <Plus />
              添加任务
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
