import { useState } from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";
import { BankMark, ProgressBar } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { PlanProject } from "@/lib/queries";
import type { Bank } from "@/model/mock-data";
import { after, dateKey } from "@/model/planning";
import { useAppStore } from "@/model/store";

function Milestones({
  project,
  today,
  color,
}: {
  today: string;
  project: PlanProject;
  color: string;
}) {
  const { t } = useTranslation();
  const total = project.completed + project.remaining;
  const daysLeft = differenceInCalendarDays(
    parseISO(project.targetDate),
    parseISO(today),
  );
  const dates = [
    [t("study.plan.next"), project.nextDate ?? t("study.plan.unknown")],
    [t("study.plan.final"), project.finalDate],
    [
      t("study.plan.exam"),
      project.targetDate,
      daysLeft > 0 ? t("study.plan.countdown", { count: daysLeft }) : null,
    ],
  ];
  return (
    <dl className="mt-4 grid grid-cols-2 gap-4 text-xs tabular-nums sm:grid-cols-4 sm:pl-10">
      <div>
        <dt className="text-muted-foreground">
          {t("study.plan.today")} · {t(`study.plan.phase.${project.phase}`)}
        </dt>
        <dd className="mt-1 flex items-center gap-2">
          {total ? (
            <>
              <span>
                {project.completed} / {total}
              </span>
              <ProgressBar
                className="w-14"
                value={(project.completed / total) * 100}
                color={color}
              />
            </>
          ) : (
            t("study.today.idle")
          )}
        </dd>
      </div>
      {dates.map(([label, date, countdown]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
            {date}
            {countdown && <span className="font-medium">{countdown}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ProjectGoal({
  bank,
  project,
  today,
}: {
  bank: Bank;
  today?: string;
  project?: PlanProject;
}) {
  const { t } = useTranslation();
  const updateBank = useAppStore((s) => s.updateBank);
  const [mode, setMode] = useState<"edit" | "leave" | null>(null);
  const [examDate, setDate] = useState("");
  const [score, setScore] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tomorrow, setTomorrow] = useState("");
  const joinLabel = t(bank.planId ? "study.plan.rejoin" : "study.plan.join");
  const action = project ? t("study.plan.edit") : joinLabel;
  const saveLabel = project ? t("study.plan.save") : joinLabel;
  const submitLabel = mode === "leave" ? t("study.plan.leave") : saveLabel;
  function edit() {
    const minDate = dateKey(after(new Date(), 1));
    setTomorrow(minDate);
    setDate(bank.examDate >= minDate ? bank.examDate : "");
    setScore("");
    setMode("edit");
  }
  async function save() {
    if (busy) return;
    const leaving = mode === "leave";
    const targetScore = Number(score);
    if (
      !leaving &&
      (examDate <= dateKey(new Date()) ||
        !Number.isInteger(targetScore) ||
        targetScore < 1 ||
        targetScore > 100)
    ) {
      setError(t("study.plan.invalid"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      // 过期题库可能仍有旧计划标识，重新加入时应创建新计划。
      const planAction = project ? "update" : "join";
      await updateBank(bank.id, {
        examDate: leaving ? "" : examDate,
        targetScore: leaving ? bank.targetScore : targetScore,
        planAction: leaving ? "leave" : planAction,
      });
      setMode(null);
    } catch {
      setError(t("study.plan.saveFailed"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="border-b py-5">
      <div className="flex flex-wrap items-center gap-3">
        <BankMark icon={bank.icon} color={bank.color} size="sm" />
        <div className="min-w-0 flex-1">
          <Tooltip>
            <TooltipTrigger>
              <h3 className="truncate font-medium">{bank.name}</h3>
            </TooltipTrigger>
            <TooltipContent>{bank.name}</TooltipContent>
          </Tooltip>
          <p className="text-xs text-muted-foreground">
            {t("common.questions", { n: bank.questionCount })}
            {project &&
              ` · ${t("study.plan.target", { score: bank.targetScore })}`}
          </p>
        </div>
        {!mode && (
          <div className="flex w-full flex-wrap gap-1 pl-10 sm:w-auto sm:justify-end sm:pl-0">
            <Button variant="outline" size="sm" onClick={edit}>
              {action}
            </Button>
            {project && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => setMode("leave")}
              >
                {t("study.plan.leave")}
              </Button>
            )}
          </div>
        )}
      </div>
      {project && today && (
        <Milestones project={project} today={today} color={bank.color} />
      )}
      {mode && (
        <form
          className="mt-4 sm:pl-10"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset
            disabled={busy}
            className="flex flex-wrap items-end gap-3 text-xs"
          >
            {mode === "edit" ? (
              <>
                <DatePicker
                  min={tomorrow}
                  value={examDate}
                  onChange={setDate}
                  placeholder={t("study.plan.selectDate")}
                  className="w-44"
                />
                <Tooltip open={!!error} onOpenChange={() => {}}>
                  <TooltipTrigger>
                    <Input
                      className="w-44"
                      type="number"
                      min={1}
                      max={100}
                      step={1}
                      placeholder={t("study.plan.score")}
                      value={score}
                      onChange={(e) => {
                        setScore(e.target.value);
                        if (error) setError("");
                      }}
                    />
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{error}</TooltipContent>
                </Tooltip>
              </>
            ) : (
              <p className="self-center">{t("study.plan.confirm")}</p>
            )}
            <div className="flex gap-2">
              <Button
                type="submit"
                size="sm"
                variant={mode === "leave" ? "destructive" : "default"}
              >
                {busy ? t("study.plan.saving") : submitLabel}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setMode(null);
                  setError("");
                }}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
    </article>
  );
}
