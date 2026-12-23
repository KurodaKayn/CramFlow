import { useMemo, useState } from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import {
  CalendarClock,
  CircleAlert,
  ListChecks,
  Play,
  Target,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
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

function ActivityTooltip({
  active,
  payload,
  label,
}: Pick<TooltipContentProps<number, string>, "active" | "payload" | "label">) {
  if (!active || !payload.length) return null;
  return (
    <div className="space-y-2 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm tabular-nums">
      <p className="text-muted-foreground">{label}</p>
      {payload.map(({ name, value, color, dataKey }) => (
        <div className="flex items-center gap-2" key={String(dataKey)}>
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: color }}
          />
          {name}
          <strong className="ml-auto pl-4">{value}</strong>
        </div>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const navigate = useNavigate();
  const banks = useAppStore((state) => state.banks);
  const activity = useAppStore((state) => state.activity);
  const { data: planDays, isPending } = usePlan();
  const today = planDays?.[0];
  const [fallbackDay] = useState(() => dateKey(new Date()));
  const plans = useMemo(
    () => new Map(today?.projects.map((project) => [project.id, project])),
    [today?.projects],
  );
  const day = today?.day ?? fallbackDay;
  const { range = 7 } = useSearch({ from: "/auth/layout/dashboard" });
  const setRange = (days: number) =>
    void navigate({
      to: "/dashboard",
      search: { range: days === 7 ? undefined : days },
      replace: true,
      resetScroll: false,
    });
  const rangeOptions = [
    { value: 7, label: t("study.dashboard.last7Days") },
    { value: 30, label: t("study.dashboard.last30Days") },
  ];
  const start = new Date(`${day}T12:00:00`);
  const next = useMemo(
    () =>
      banks
        .filter((b) => b.planId && b.examDate >= day)
        .sort((a, b) => a.examDate.localeCompare(b.examDate))[0],
    [banks, day],
  );
  const { weighted, weightedQuestions } = useMemo(() => {
    let weighted = 0;
    let weightedQuestions = 0;
    for (const bank of banks) {
      const score = plans.get(bank.id)?.score;
      if (score == null || bank.questionCount <= 0) continue;
      weighted += score * bank.questionCount;
      weightedQuestions += bank.questionCount;
    }
    return { weighted, weightedQuestions };
  }, [banks, plans]);
  const exam = next && parseISO(next.examDate);
  const { daily, studied } = useMemo(() => {
    const daily = new Map<string, { answered: number; correct: number }>();
    const ids = new Set<(typeof activity)[number]["id"]>();
    for (const result of activity) {
      ids.add(result.id);
      const date = dateKey(new Date(result.at));
      const totals = daily.get(date) ?? { answered: 0, correct: 0 };
      totals.answered++;
      if (result.correct) totals.correct++;
      daily.set(date, totals);
    }
    return { daily, studied: ids.size };
  }, [activity]);
  const trend = Array.from({ length: range }, (_, i) => {
    const date = dateKey(after(start, i - range + 1));
    return {
      date: date.slice(5),
      ...(daily.get(date) ?? { answered: 0, correct: 0 }),
    };
  });
  const count = trend.reduce((s, r) => s + r.answered, 0);
  const right = trend.reduce((s, r) => s + r.correct, 0);
  const mastered = banks.reduce((s, b) => s + b.mastered, 0);
  const risk = banks.reduce((s, b) => s + b.highRisk, 0);
  const totalQuestions = banks.reduce((s, b) => s + b.questionCount, 0);
  const fresh = Math.max(0, totalQuestions - studied);
  return (
    <div className="page-enter">
      <PageHeader title={t("study.dashboard.title")} />
      <div className="grid gap-x-6 border-b border-border/70 pb-2 tabular-nums sm:grid-cols-2 xl:grid-cols-4 [&>div]:min-w-0 [&>div]:px-0 [overflow-wrap:anywhere]">
        <StatCard
          icon={Target}
          label={t("study.dashboard.weightedScore")}
          value={
            weightedQuestions
              ? (weighted / weightedQuestions).toFixed(1)
              : t("study.dashboard.noForecast")
          }
          note={t("study.dashboard.weightedNote")}
        />
        <StatCard
          icon={CalendarClock}
          label={t("study.dashboard.nextExam")}
          value={
            exam
              ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
                  differenceInCalendarDays(exam, start),
                  "day",
                )
              : t("common.notSet")
          }
          note={
            exam
              ? `${exam.toLocaleDateString(locale, { dateStyle: "medium" })} · ${next.name}`
              : t("study.dashboard.nextExamNote")
          }
        />
        <StatCard
          icon={ListChecks}
          label={t("study.dashboard.todayQueue")}
          value={isPending ? t("common.none") : (today?.queue.length ?? 0)}
          note={
            isPending
              ? t("common.loading")
              : t("study.dashboard.practicedToday", {
                  n: today?.completed ?? 0,
                })
          }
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
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 5"
                strokeOpacity={0.55}
              />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                fontSize={11}
                stroke="var(--muted-foreground)"
              />
              <YAxis
                width={32}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                fontSize={11}
                stroke="var(--muted-foreground)"
              />
              <Tooltip
                cursor={{ stroke: "var(--border)", strokeDasharray: "4 4" }}
                content={ActivityTooltip}
              />
              <Line
                dot={false}
                activeDot={{ r: 3 }}
                isAnimationActive={false}
                strokeWidth={2}
                dataKey="answered"
                name={t("study.dashboard.chartAnswered")}
                stroke="var(--primary)"
              />
              <Line
                dot={false}
                activeDot={{ r: 3 }}
                isAnimationActive={false}
                strokeWidth={2}
                dataKey="correct"
                name={t("study.dashboard.chartCorrect")}
                stroke="#c59043"
              />
            </LineChart>
          </ResponsiveContainer>
        </section>
        <section className="border-t border-border/80 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <h2 className="text-sm font-semibold leading-8">
            {t("study.dashboard.projectsSummary")}
          </h2>
          {totalQuestions ? (
            Object.entries({
              stable: mastered,
              borderline: totalQuestions - mastered - risk - fresh,
              high_risk: risk,
              unseen: fresh,
            }).map(([key, n]) => (
              <div className="mt-6 space-y-2 text-xs" key={key}>
                <div className="flex justify-between gap-2 text-muted-foreground">
                  {t(`question.status.${key}`)}
                  <span className="font-medium text-foreground tabular-nums">
                    {n}
                  </span>
                </div>
                <ProgressBar value={(100 * n) / totalQuestions} />
              </div>
            ))
          ) : (
            <p className="mt-6 text-xs text-muted-foreground">
              {t("study.dashboard.noQuestions")}
            </p>
          )}
        </section>
      </div>
      <section className="@container border-t border-border/70 pt-6">
        <div className="flex flex-wrap items-center gap-3 pb-3">
          <h2 className="mr-auto text-sm font-semibold">
            <button
              type="button"
              className="cursor-pointer py-2 hover:underline underline-offset-4"
              onClick={() => navigate({ to: "/banks" })}
            >
              {t("study.dashboard.allProjects")}
            </button>
          </h2>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate({ to: "/plan" })}
            >
              <CalendarClock />
              {t("study.dashboard.managePlan")}
            </Button>
            <Button size="sm" onClick={() => navigate({ to: "/today" })}>
              <Play />
              {t("study.dashboard.todayPractice")}
            </Button>
          </div>
        </div>
        <div aria-busy={isPending} className="divide-y divide-border/60">
          {banks.map((b) => {
            const project = plans.get(b.id);
            return (
              <button
                type="button"
                className="grid w-full cursor-pointer grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 py-4 text-left text-sm hover:bg-muted/50 @2xl:grid-cols-[2rem_minmax(0,1fr)_9rem_14rem]"
                key={b.id}
                onClick={() =>
                  navigate({ to: "/banks/$bankId", params: { bankId: b.id } })
                }
              >
                <BankMark size="sm" icon={b.icon} color={b.color} />
                <span className="truncate font-medium" title={b.name}>
                  {b.name}
                </span>
                {isPending && b.planId ? (
                  <span
                    aria-hidden
                    className="col-start-2 h-4 w-3/4 rounded bg-muted motion-safe:animate-pulse @2xl:col-span-2 @2xl:justify-self-end"
                  />
                ) : (
                  project && (
                    <>
                      <span className="col-start-2 text-xs text-muted-foreground tabular-nums @2xl:col-start-auto @2xl:text-right">
                        {t("study.dashboard.remaining", {
                          n: project.remaining,
                        })}
                      </span>
                      <span className="col-start-2 text-xs tabular-nums @2xl:col-start-auto @2xl:text-right">
                        {project.score == null
                          ? t("study.dashboard.noForecast")
                          : t("study.dashboard.expectedVsTarget", {
                              predicted: project.score,
                              target: b.targetScore,
                            })}
                      </span>
                    </>
                  )
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
