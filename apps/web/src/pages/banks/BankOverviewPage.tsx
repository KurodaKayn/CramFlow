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
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const { bankId } = useParams();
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
            ...(examDate
              ? [
                  {
                    day: t("banks.overview.examDay"),
                    score: memory.examRetention,
                  },
                ]
              : []),
          ]
        : [],
    [memory, at, examDate, t],
  );
  if (!bank) return null;

  return (
    <div>
      <PageHeader
        title={t("banks.overview.title")}
        description={t("banks.overview.description")}
        actions={
          <Button
            variant="outline"
            onClick={() => navigate(`/banks/${bank.id}/practice`)}
          >
            <Play />
            {t("banks.overview.quickPractice")}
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
          label={
            examDate
              ? t("banks.overview.examPredictedScore")
              : t("banks.overview.currentPredictedScore")
          }
          value={bank.predictedScore}
          suffix={t("banks.overview.pointsSuffix")}
          note={t("banks.overview.scoreNote", {
            target: bank.targetScore,
            gap: Math.max(0, bank.targetScore - bank.predictedScore).toFixed(1),
          })}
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
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <Card className="border-0 ring-border/80">
          <CardContent className="p-5 md:p-6">
            <SectionTitle
              title={t("banks.overview.retentionTitle")}
              description={t("banks.overview.retentionDescription")}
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
                    name={t("banks.overview.projectedScore")}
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
            <SectionTitle
              title={t("banks.overview.masteryTitle")}
              description={t("banks.overview.masteryDescription")}
            />
            <div className="mb-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-muted/60 p-3">
                <div className="text-muted-foreground">
                  {t("banks.overview.selectedRetention")}
                </div>
                <strong className="mt-1 block text-lg">
                  {memory?.currentRetention ?? "—"}%
                </strong>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <div className="text-muted-foreground">
                  {t("banks.overview.examRetention")}
                </div>
                <strong className="mt-1 block text-lg">
                  {examDate
                    ? `${memory?.examRetention ?? "—"}%`
                    : t("common.notSet")}
                </strong>
              </div>
            </div>
            <div className="mb-5 space-y-2 text-xs">
              <label className="flex items-center justify-between gap-3">
                <span>{t("banks.overview.predictDate")}</span>
                <Input
                  type="date"
                  min={today}
                  value={at}
                  onChange={(event) => setAt(event.target.value)}
                  className="h-8 w-36"
                />
              </label>
              <input
                aria-label={t("banks.overview.predictDateSlider")}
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
              {[
                {
                  label: t("banks.overview.mastered"),
                  value: memory?.mastered ?? 0,
                  color: "#6e675a",
                },
                {
                  label: t("banks.overview.borderline"),
                  value: Math.max(
                    0,
                    (memory?.studied ?? 0) -
                      (memory?.mastered ?? 0) -
                      (memory?.highRisk ?? 0),
                  ),
                  color: "#d18b38",
                },
                {
                  label: t("banks.overview.highRisk"),
                  value: memory?.highRisk ?? 0,
                  color: "#ce7656",
                },
                {
                  label: t("banks.overview.unpracticed"),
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
                    <span className="font-medium">
                      {t("banks.overview.questionValue", { n: item.value })}
                    </span>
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
              {t("banks.overview.forecastNote")}
            </div>
            <Button className="mt-4 w-full" onClick={() => navigate("/today")}>
              {t("banks.overview.goToday")}
              <ArrowRight />
            </Button>
          </CardContent>
        </Card>
      </div>
      <Card className="mt-5 border-0 ring-border/80">
        <CardContent className="p-5 md:p-6">
          <SectionTitle
            title={t("banks.overview.attentionTitle")}
            description={t("banks.overview.attentionDescription")}
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/banks/${bank.id}/questions`)}
              >
                {t("banks.overview.manageAll")}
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
              <div className="rounded-xl border border-dashed py-10 text-center text-xs text-muted-foreground">
                {t("banks.overview.emptyQuestions")}
                <Button
                  variant="link"
                  onClick={() => navigate(`/banks/${bank.id}/import`)}
                >
                  <Upload />
                  {t("banks.overview.importNow")}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
