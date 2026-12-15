import { useState } from "react";
import {
  CalendarClock,
  CircleAlert,
  ListChecks,
  Play,
  Target,
} from "lucide-react";
import { useTranslation } from "react-i18next";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { labelFrom } from "@/lib/utils";
import { useAppStore, usePlan } from "@/model/store";
import { after, dateKey } from "@/model/planning";
export function DashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { banks, activity } = useAppStore();
  const { data: planDays, isPending } = usePlan();
  const today = planDays?.[0];
  const [fallbackDay] = useState(() => dateKey(new Date()));
  const plans = new Map(
    today?.projects.map((project) => [project.id, project]),
  );
  const day = today?.day ?? fallbackDay;
  const [range, setRange] = useState(7);
  const rangeOptions = [
    { value: 7, label: t("study.dashboard.last7Days") },
    { value: 30, label: t("study.dashboard.last30Days") },
  ];
  const start = new Date(`${day}T12:00:00`);
  const next = banks
    .filter((b) => b.planId && b.examDate >= day)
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
      answered: results.length,
      correct: results.filter((r) => r.correct).length,
    };
  });
  const count = trend.reduce((s, r) => s + r.answered, 0);
  const right = trend.reduce((s, r) => s + r.correct, 0);
  const mastered = banks.reduce((s, b) => s + b.mastered, 0);
  const risk = banks.reduce((s, b) => s + b.highRisk, 0);
  const studied = new Set(activity.map((r) => r.id));
  const totalQuestions = banks.reduce((s, b) => s + b.questionCount, 0);
  const fresh = Math.max(0, totalQuestions - studied.size);
  return (
    <main className="page-enter">
      <PageHeader title={t("study.dashboard.title")} />
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 border-b">
        <StatCard
          icon={Target}
          label={t("study.dashboard.weightedScore")}
          value={
            totalQuestions
              ? (weighted / totalQuestions).toFixed(1)
              : t("common.none")
          }
          note={t("study.dashboard.weightedNote")}
        />
        <StatCard
          icon={CalendarClock}
          label={t("study.dashboard.nextExam")}
          value={next?.examDate || t("common.notSet")}
          note={next?.name || t("study.dashboard.nextExamNote")}
        />
        <StatCard
          icon={ListChecks}
          label={t("study.dashboard.todayQueue")}
          value={isPending ? t("common.loading") : (today?.queue.length ?? 0)}
          note={t("study.dashboard.practicedToday", {
            n: today?.completed ?? 0,
          })}
        />
        <StatCard
          icon={CircleAlert}
          label={t("study.dashboard.highRisk")}
          value={risk}
          note={t("study.dashboard.masteredUnseen", { mastered, fresh })}
        />
      </div>
      <div className="grid gap-8 py-8 lg:grid-cols-[2fr_1fr]">
        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-sm font-semibold">
              {t("study.dashboard.activity")}
            </h2>
            <Select
              value={String(range)}
              onValueChange={(v) => v && setRange(+v)}
              itemToStringLabel={labelFrom(rangeOptions)}
            >
              <SelectTrigger aria-label={t("study.dashboard.rangeLabel")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {rangeOptions.map((o) => (
                  <SelectItem key={o.value} value={String(o.value)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/plan")}
            >
              <CalendarClock />
              {t("study.dashboard.managePlan")}
            </Button>
            <Button size="sm" onClick={() => navigate("/today")}>
              <Play />
              {t("study.dashboard.todayPractice")}
            </Button>
          </div>
          <p className="my-4 text-xs text-muted-foreground">
            {t("study.dashboard.activitySummary", {
              total: count,
              right,
              accuracy: count
                ? `${Math.round((right / count) * 100)}%`
                : t("common.none"),
            })}
          </p>
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={trend}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="date" />
              <YAxis width={32} allowDecimals={false} />
              <Tooltip />
              <Line
                dataKey="answered"
                name={t("study.dashboard.chartAnswered")}
                stroke="var(--primary)"
              />
              <Line
                dataKey="correct"
                name={t("study.dashboard.chartCorrect")}
                stroke="#c59043"
              />
            </LineChart>
          </ResponsiveContainer>
        </section>
        <section className="bg-muted p-5 rounded-lg">
          <h2 className="font-semibold">
            {t("study.dashboard.memoryDistribution", {
              n: totalQuestions,
            })}
          </h2>
          {Object.entries({
            stable: mastered,
            borderline: totalQuestions - mastered - risk - fresh,
            high_risk: risk,
            unseen: fresh,
          }).map(([key, n]) => (
            <div className="mt-5 text-xs" key={key}>
              {t(`question.status.${key}`)} · {n}
              <ProgressBar value={(100 * n) / (totalQuestions || 1)} />
            </div>
          ))}
        </section>
      </div>
      <Button variant="ghost" onClick={() => navigate("/banks")}>
        {t("study.dashboard.allProjects")}
      </Button>
      {banks.map((b) => (
        <button
          type="button"
          className="flex w-full border-b py-4 gap-4 items-center text-sm text-left hover:bg-muted"
          key={b.id}
          onClick={() => navigate(`/banks/${b.id}`)}
        >
          <BankMark name={b.name} color={b.color} />
          <span className="flex-1">{b.name}</span>
          {plans.has(b.id) && (
            <>
              <span>
                {t("study.dashboard.remaining", {
                  n: plans.get(b.id)?.remaining,
                })}
              </span>
              <span>
                {t("study.dashboard.expectedVsTarget", {
                  predicted: plans.get(b.id)?.score,
                  target: b.targetScore,
                })}
              </span>
            </>
          )}
        </button>
      ))}
    </main>
  );
}
