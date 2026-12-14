import { useEffect, useState } from "react";
import { CalendarDays, Target, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { labelFrom } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader, ProgressBar } from "@/components/shared";
import { useAppStore, usePlan } from "@/model/store";
import type { Bank } from "@/model/mock-data";

function ProjectGoal({ bank }: { bank: Bank }) {
  const { t } = useTranslation();
  const updateBank = useAppStore((state) => state.updateBank);
  const [examDate, setExamDate] = useState(bank.examDate ?? "");
  const [targetScore, setTargetScore] = useState(String(bank.targetScore));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  return (
    <Card className="border-0 ring-border/80">
      <CardContent className="p-5 md:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span
            className="size-3 rounded-full"
            style={{ background: bank.color }}
          />
          <h2 className="font-heading text-lg font-semibold">{bank.name}</h2>
          <span className="ml-auto text-xs text-muted-foreground">
            {t("common.questions", { n: bank.questionCount })}
          </span>
        </div>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setNotice("");
            try {
              await updateBank(bank.id, {
                examDate,
                targetScore: Number(targetScore),
              });
              setNotice(t("study.plan.goalSaved"));
            } catch (error) {
              setNotice((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-xs">
              <span className="flex items-center gap-2">
                <CalendarDays className="size-4" />
                {t("study.plan.examDateLabel")}
              </span>
              <DatePicker
                value={examDate}
                onChange={setExamDate}
                placeholder={t("study.plan.examDateLabel")}
                className="w-full"
              />
            </label>
            <label className="space-y-2 text-xs">
              <span className="flex items-center gap-2">
                <Target className="size-4" />
                {t("study.plan.targetScoreLabel")}
              </span>
              <Input
                type="number"
                min={1}
                max={100}
                step={1}
                required
                value={targetScore}
                onChange={(event) => setTargetScore(event.target.value)}
              />
            </label>
          </div>
          <div className="my-5">
            <div className="mb-2 flex justify-between text-xs text-muted-foreground">
              <span>
                {bank.examDate
                  ? t("study.plan.examWeightedScore")
                  : t("study.plan.currentWeightedScore")}
              </span>
              <span>{bank.predictedScore} / 100</span>
            </div>
            <ProgressBar value={bank.predictedScore} color={bank.color} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="text-xs text-muted-foreground">
              {notice || t("study.plan.disclaimer")}
            </p>
            <Button type="submit" disabled={busy}>
              {busy ? t("study.plan.saving") : t("study.plan.saveGoal")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Week({ onGoToday }: { onGoToday: () => void }) {
  const { t } = useTranslation();
  const {
    questions,
    banks,
    dailyMinutes,
    setDailyMinutes,
    moves,
    move,
    loadQuestions,
  } = useAppStore();
  const [span, setSpan] = useState(7);
  const { data } = usePlan(span + 1);
  const days = data ?? [];
  const week = days.slice(0, 7);
  const stems = new Map(questions.map((q) => [q.id, q.stem]));
  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);
  return (
    <section className="mb-6 border-y py-5 text-xs">
      <div className="flex flex-wrap gap-4 items-center">
        <strong>{t("study.plan.nextSevenDays")}</strong>
        <label>
          {t("study.plan.dailyMinutes", { minutes: dailyMinutes })}{" "}
          <Slider
            className="w-40 align-middle"
            min={15}
            max={120}
            step={5}
            value={dailyMinutes}
            onValueChange={(value) => setDailyMinutes(Number(value))}
          />
        </label>
        <Button variant="ghost" size="sm" onClick={() => move({})}>
          {t("study.plan.clearManual")}
        </Button>
        <Button className="ml-auto" size="sm" onClick={onGoToday}>
          {t("study.plan.goToday")}
          <ArrowRight />
        </Button>
      </div>
      <p className="my-3 text-muted-foreground">{t("study.plan.weekHint")}</p>
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 divide-x border-y">
        {week.map((d) => (
          <div
            className="min-w-0 p-2"
            key={d.day}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              if (stems.has(id)) move({ ...moves, [id]: d.day });
            }}
          >
            <strong>
              {t("study.plan.dayQueue", {
                day: d.day.slice(5),
                n: d.queue.length,
              })}
            </strong>
            <div className="h-48 overflow-auto">
              {d.queue.map((q) => (
                <div
                  className="mt-2 cursor-grab bg-muted p-2"
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", q.id)
                  }
                  key={q.id}
                >
                  <p className="truncate" title={stems.get(q.id)}>
                    {stems.get(q.id)}
                  </p>
                  <Select
                    aria-label={t("study.plan.firstDateLabel")}
                    itemToStringLabel={labelFrom(
                      week.map((w) => ({
                        value: w.day,
                        label: w.day.slice(5),
                      })),
                    )}
                    value={moves[q.id] ?? ""}
                    onValueChange={(v) => move({ ...moves, [q.id]: v ?? "" })}
                  >
                    <SelectTrigger className="mt-1 w-full text-muted-foreground">
                      <SelectValue placeholder={t("common.auto")} />
                    </SelectTrigger>
                    <SelectContent>
                      {week.map((w) => (
                        <SelectItem key={w.day} value={w.day}>
                          {w.day.slice(5)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-4 flex-wrap items-center">
        <Select
          aria-label={t("study.plan.simulateDaysLabel")}
          itemToStringLabel={labelFrom(
            [7, 30, 90].map((n) => ({
              value: String(n),
              label: t("study.plan.simulateDays", { n }),
            })),
          )}
          value={String(span)}
          onValueChange={(v) => v && setSpan(+v)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[7, 30, 90].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {t("study.plan.simulateDays", { n })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {banks.map((b, i) => {
          const stop = days.find((d) => d.day === b.examDate) ?? days[span];
          const project = stop?.projects[i];
          if (!stop || !project) return null;
          return (
            <span key={b.id}>
              {t("study.plan.bankPrediction", {
                name: b.name,
                date: project.targetDate,
                kind:
                  project.targetDate === b.examDate
                    ? t("study.plan.examKind.exam")
                    : t("study.plan.examKind.target"),
                score: project.score,
              })}
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-muted-foreground">{t("study.plan.targetHint")}</p>
    </section>
  );
}
export function PlanPage() {
  const { t } = useTranslation();
  const banks = useAppStore((state) => state.banks);
  const navigate = useNavigate();
  return (
    <div className="page-enter">
      <PageHeader title={t("study.plan.title")} />
      {banks.length > 0 && <Week onGoToday={() => navigate("/today")} />}
      {banks.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center">
            <p className="mb-4 text-sm text-muted-foreground">
              {t("study.plan.emptyTitle")}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => navigate("/today")}>
                {t("study.plan.goToday")}
                <ArrowRight />
              </Button>
              <Button onClick={() => navigate("/banks")}>
                {t("study.plan.manageProjects")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {banks.map((bank) => (
            <ProjectGoal key={bank.id} bank={bank} />
          ))}
        </div>
      )}
    </div>
  );
}
