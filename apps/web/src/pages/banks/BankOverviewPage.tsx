import {
  ArrowRight,
  BookOpenCheck,
  CircleAlert,
  Clock3,
  Target,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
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
import { Slider } from "@/components/ui/slider";
import {
  PageHeader,
  ProgressBar,
  SectionTitle,
  StatCard,
} from "@/components/shared";
import { dateKey } from "@/model/planning";
import { useAppStore, usePlan } from "@/model/store";
import { api } from "@/lib/api";
import { DatePicker } from "@/components/ui/date-picker";

export function BankOverviewPage() {
  const { t } = useTranslation();
  const { bankId } = useParams({ from: "/auth/layout/banks/$bankId" });
  const navigate = useNavigate();
  const bank = useAppStore((state) =>
    state.banks.find((item) => item.id === bankId),
  );
  const allQuestions = useAppStore((state) => state.questions);
  const questions = allQuestions.filter(
    (question) => question.bankId === bankId,
  );
  const { data: planDays } = usePlan();
  const progress = planDays?.[0]?.projects.find((p) => p.id === bankId);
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
    studied: number;
    unstudied: number;
    mastered: number;
    highRisk: number;
  } | null>(null);
  const [today] = useState(() => dateKey(new Date()));
  const { at = today } = useSearch({ from: "/auth/layout/banks/$bankId/" });
  const setAt = (date: string) =>
    void navigate({
      to: "/banks/$bankId",
      params: { bankId },
      search: { at: date === today ? undefined : date },
      replace: true,
      resetScroll: false,
    });
  const memory =
    response && response.date === at && response.bankId === bankId
      ? response
      : null;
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
  const examDate = progress?.targetDate ?? "";
  const forecast = memory?.studied ? memory.currentRetention : null;
  const selectedForecast = at === examDate ? progress?.score : forecast;
  const trendData = [];
  if (selectedForecast != null)
    trendData.push({ day: at, score: selectedForecast });
  if (examDate && progress?.score != null && at !== examDate) {
    trendData.push({ day: examDate, score: progress.score });
    trendData.sort((a, b) => a.day.localeCompare(b.day));
  }
  const examLabel = examDate
    ? t("banks.overview.noForecast")
    : t("common.notSet");
  if (!bank) return null;

  return (
    <div>
      <PageHeader title={t("banks.overview.title")} />
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("banks.overview.currentPredictedScore")}
          value={progress?.score ?? t("banks.overview.noForecast")}
          suffix={
            progress?.score == null ? "" : t("banks.overview.pointsSuffix")
          }
          note={
            progress?.score == null
              ? t("banks.overview.noForecastNote")
              : t("banks.overview.scoreNote", {
                  target: bank.targetScore,
                  gap: Math.max(0, bank.targetScore - progress.score).toFixed(
                    1,
                  ),
                })
          }
          icon={Target}
          trend="up"
        />
        <StatCard
          label={t("banks.overview.totalQuestions")}
          value={bank.questionCount}
          suffix={t("banks.overview.questionSuffix")}
          note={t("banks.overview.masteredNote", { n: bank.mastered })}
          icon={BookOpenCheck}
          accent="#8b8172"
        />
        <StatCard
          label={t("banks.overview.highRisk")}
          value={bank.highRisk}
          suffix={t("banks.overview.questionSuffix")}
          note={t("banks.overview.highRiskNote")}
          icon={CircleAlert}
          accent="#ce7656"
        />
        <StatCard
          label={t("banks.overview.lastStudy")}
          value={last ?? t("banks.overview.notPracticed")}
          note={t("banks.overview.todayNote", {
            done: progress?.completed ?? 0,
            remaining: progress?.remaining ?? 0,
          })}
          icon={Clock3}
          accent="#d18b38"
        />
      </div>
      <div className="mt-3 grid gap-x-10 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <section className="min-w-0 border-t py-5">
          <SectionTitle
            title={t("banks.overview.retentionTitle")}
            description={t("banks.overview.retentionDescription")}
          />
          {trendData.length ? (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendData}
                  margin={{ top: 10, right: 12, left: -20, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--border)" />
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
                    name={t("banks.overview.projectedScore")}
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill="none"
                    dot={{ r: 3, fill: "var(--primary)" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-10 text-center text-xs text-muted-foreground">
              {t("banks.overview.noForecastNote")}
            </p>
          )}
        </section>
        <section className="min-w-0 border-t py-5">
          <SectionTitle
            title={t("banks.overview.masteryTitle")}
            description={t("banks.overview.masteryDescription")}
          />
          <div className="mb-5 grid grid-cols-2 gap-3 text-xs">
            <div className="tabular-nums">
              <div className="text-muted-foreground">
                {t("banks.overview.selectedRetention")}
              </div>
              <strong className="mt-1 block text-lg">
                {selectedForecast != null
                  ? `${selectedForecast} ${t("banks.overview.pointsSuffix")}`
                  : "—"}
              </strong>
            </div>
            <div className="tabular-nums">
              <div className="text-muted-foreground">
                {t("banks.overview.examRetention")}
              </div>
              <strong className="mt-1 block text-lg">
                {progress?.score != null
                  ? `${progress.score} ${t("banks.overview.pointsSuffix")}`
                  : examLabel}
              </strong>
            </div>
          </div>
          <div className="mb-5 space-y-2 text-xs">
            <label className="flex items-center justify-between gap-3">
              <span>{t("banks.overview.predictDate")}</span>
              <DatePicker
                min={today}
                value={at}
                onChange={setAt}
                className="h-8 w-36"
              />
            </label>
            <Slider
              aria-label={t("banks.overview.predictDateSlider")}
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
              onValueChange={(value) =>
                setAt(
                  new Date(new Date(today).getTime() + Number(value) * 86400000)
                    .toISOString()
                    .slice(0, 10),
                )
              }
              className="w-full"
            />
            <div className="text-muted-foreground">
              {examDate
                ? t("banks.overview.studySummaryWithExam", {
                    studied: memory?.studied ?? 0,
                    unstudied: memory?.unstudied ?? questions.length,
                    date: examDate,
                  })
                : t("banks.overview.studySummary", {
                    studied: memory?.studied ?? 0,
                    unstudied: memory?.unstudied ?? questions.length,
                  })}
            </div>
          </div>
          <div className="space-y-5">
            {questions.length > 0 && memory ? (
              [
                {
                  label: t("banks.overview.mastered"),
                  value: memory.mastered,
                  color: "#6e675a",
                },
                {
                  label: t("banks.overview.borderline"),
                  value: Math.max(
                    0,
                    memory.studied - memory.mastered - memory.highRisk,
                  ),
                  color: "#d18b38",
                },
                {
                  label: t("banks.overview.highRisk"),
                  value: memory.highRisk,
                  color: "#ce7656",
                },
                {
                  label: t("banks.overview.unpracticed"),
                  value: memory.unstudied,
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
                    <span className="font-medium">
                      {t("banks.overview.questionValue", { n: item.value })}
                    </span>
                  </div>
                  <ProgressBar
                    value={(item.value / bank.questionCount) * 100}
                    color={item.color}
                  />
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">
                {t("banks.overview.noQuestions")}
              </p>
            )}
          </div>
          <div className="mt-5 text-xs leading-6 text-muted-foreground">
            {t("banks.overview.forecastNote")}
          </div>
          <Button
            className="mt-4 w-full"
            onClick={() => navigate({ to: "/today" })}
          >
            {t("banks.overview.goToday")}
            <ArrowRight />
          </Button>
        </section>
      </div>
      <section className="border-t py-5">
        <SectionTitle
          title={t("banks.overview.attentionTitle")}
          description={t("banks.overview.attentionDescription")}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                navigate({
                  to: "/banks/$bankId/questions",
                  params: { bankId: bank.id },
                })
              }
            >
              {t("banks.overview.manageAll")}
            </Button>
          }
        />
        <div className="divide-y">
          {questions.slice(0, 4).map((question) => (
            <button
              type="button"
              key={question.id}
              onClick={() =>
                navigate({
                  to: "/banks/$bankId/questions",
                  params: { bankId: bank.id },
                })
              }
              className="flex w-full items-center gap-2 py-3 text-left hover:text-primary sm:gap-4"
            >
              <Badge variant="secondary">
                {t(`question.type.${question.type}`)}
              </Badge>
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
                  question.status === "high_risk" ? "destructive" : "outline"
                }
              >
                {t(`question.status.${question.status}`)}
              </Badge>
              <ArrowRight className="size-3.5 text-muted-foreground" />
            </button>
          ))}
          {questions.length === 0 && (
            <div className="py-10 text-center text-xs text-muted-foreground">
              {t("banks.overview.emptyQuestions")}
              <Button
                variant="link"
                onClick={() =>
                  navigate({
                    to: "/banks/$bankId/import",
                    params: { bankId: bank.id },
                  })
                }
              >
                <Upload />
                {t("banks.overview.importNow")}
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
