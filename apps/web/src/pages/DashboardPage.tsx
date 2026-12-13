import { useState } from "react";
import {
  CalendarClock,
  CircleAlert,
  ListChecks,
  Play,
  Target,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  BankMark,
  PageHeader,
  ProgressBar,
  StatCard,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { useAppStore, usePlan } from "@/model/store";
import { after, dateKey } from "@/model/planning";
export function DashboardPage() {
  const navigate = useNavigate();
  const { banks, questions, activity } = useAppStore();
  const [today] = usePlan();
  const [range, setRange] = useState(7);
  const start = new Date(`${today.day}T12:00:00`);
  const next = banks
    .filter((b) => b.examDate >= today.day)
    .sort((a, b) => a.examDate.localeCompare(b.examDate))[0];
  const weighted = banks.reduce(
    (s, b) => s + b.predictedScore * b.questionCount,
    0,
  );
  const dates = activity.map((r) => ({ ...r, date: dateKey(new Date(r.at)) }));
  const trend = Array.from({ length: range }, (_, i) => {
    const date = dateKey(after(start, i - range + 1));
    const results = dates.filter((r) => r.date === date);
    return {
      date: date.slice(5),
      作答: results.length,
      答对: results.filter((r) => r.correct).length,
    };
  });
  const count = trend.reduce((s, t) => s + t.作答, 0);
  const right = trend.reduce((s, t) => s + t.答对, 0);
  const mastered = banks.reduce((s, b) => s + b.mastered, 0);
  const risk = banks.reduce((s, b) => s + b.highRisk, 0);
  const studied = new Set(activity.map((r) => r.id));
  const fresh = questions.filter((q) => !studied.has(q.id)).length;
  return (
    <main className="page-enter">
      <PageHeader
        title="学习概览"
        description={today.day}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/plan")}>
              <CalendarClock />
              管理规划
            </Button>
            <Button onClick={() => navigate("/today")}>
              <Play />
              今日练习
            </Button>
          </>
        }
      />
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 border-y">
        <StatCard
          icon={Target}
          label="综合预期得分"
          value={
            questions.length ? (weighted / questions.length).toFixed(1) : "暂无"
          }
          note="按项目题量加权"
        />
        <StatCard
          icon={CalendarClock}
          label="最近考试"
          value={next?.examDate || "未设置"}
          note={next?.name || "可在规划中设置考期"}
        />
        <StatCard
          icon={ListChecks}
          label="今日待练"
          value={today.queue.length}
          note={`已练 ${today.completed} 题`}
        />
        <StatCard
          icon={CircleAlert}
          label="高危遗忘"
          value={risk}
          note={`已掌握 ${mastered} · 未练 ${fresh}`}
        />
      </div>
      <div className="grid gap-8 py-8 lg:grid-cols-[2fr_1fr]">
        <section className="min-w-0">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold">学习活动</h2>
            <select
              aria-label="统计周期"
              value={range}
              onChange={(e) => setRange(+e.target.value)}
            >
              <option value={7}>近 7 天</option>
              <option value={30}>近 30 天</option>
            </select>
          </div>
          <p className="my-4 text-xs text-muted-foreground">
            共作答 {count} 次 · 答对 {right} 次 · 正确率{" "}
            {count ? `${Math.round((right / count) * 100)}%` : "暂无"}
          </p>
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={trend}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="date" />
              <YAxis width={32} allowDecimals={false} />
              <Tooltip />
              <Line dataKey="作答" stroke="var(--primary)" />
              <Line dataKey="答对" stroke="#c59043" />
            </LineChart>
          </ResponsiveContainer>
        </section>
        <section className="bg-muted p-5 rounded-lg">
          <h2 className="font-semibold">记忆分布 · {questions.length} 题</h2>
          {Object.entries({
            稳固: mastered,
            临界: questions.length - mastered - risk - fresh,
            高危: risk,
            未练: fresh,
          }).map(([label, n]) => (
            <div className="mt-5 text-xs" key={label}>
              {label} · {n}
              <ProgressBar value={(100 * n) / (questions.length || 1)} />
            </div>
          ))}
        </section>
      </div>
      <Button variant="ghost" onClick={() => navigate("/banks")}>
        全部项目
      </Button>
      {banks.map((b, i) => (
        <button
          type="button"
          className="flex w-full border-b py-4 gap-4 items-center text-sm text-left hover:bg-muted"
          key={b.id}
          onClick={() => navigate(`/banks/${b.id}`)}
        >
          <BankMark name={b.name} color={b.color} />
          <span className="flex-1">{b.name}</span>
          <span>待练 {today.projects[i].remaining} 题</span>
          <span>
            预期 {b.predictedScore} / 目标 {b.targetScore}
          </span>
        </button>
      ))}
    </main>
  );
}
