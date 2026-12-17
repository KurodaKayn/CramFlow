import { useRef, useState } from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";
import { BankMark, ProgressBar } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { planGoalSchema } from "@/lib/validation";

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
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSave = useRef<{ date: string; score: string } | null>(null);
  const joinLabel = t(bank.planId ? "study.plan.rejoin" : "study.plan.join");
  const action = project ? t("study.plan.edit") : joinLabel;
  let dialogTitle = t(
    project ? "study.plan.editTitle" : "study.plan.joinTitle",
  );
  if (mode === "leave") dialogTitle = t("study.plan.leaveTitle");
  const isValid = (date: string, value: string) =>
    planGoalSchema(dateKey(new Date())).safeParse({
      examDate: date,
      targetScore: value,
    }).success;
  function edit() {
    const minDate = dateKey(after(new Date(), 1));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    pendingSave.current = null;
    setTomorrow(minDate);
    setDate(bank.examDate >= minDate ? bank.examDate : "");
    setScore(String(bank.targetScore));
    setError("");
    setMode("edit");
  }
  async function commit(date: string, value: string, leaving: boolean) {
    const parsed = planGoalSchema(dateKey(new Date())).safeParse({
      examDate: date,
      targetScore: value,
    });
    if (!leaving && !parsed.success) {
      setError(t("study.plan.invalid"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      // 过期题库可能仍有旧计划标识，重新加入时应创建新计划。
      const planAction = project ? "update" : "join";
      await updateBank(bank.id, {
        examDate: leaving ? "" : parsed.data!.examDate,
        targetScore: leaving ? bank.targetScore : parsed.data!.targetScore,
        planAction: leaving ? "leave" : planAction,
      });
      if (leaving) setMode(null);
    } catch {
      setError(t("study.plan.saveFailed"));
    } finally {
      setBusy(false);
    }
  }
  function scheduleSave(date: string, value: string) {
    pendingSave.current = { date, score: value };
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (!isValid(date, value)) {
      saveTimer.current = null;
      setError(t("study.plan.invalid"));
      return;
    }
    setError("");
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      const next = pendingSave.current;
      pendingSave.current = null;
      if (next) void commit(next.date, next.score, false);
    }, 350);
  }
  function flushSave() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const next = pendingSave.current;
    pendingSave.current = null;
    if (mode === "edit" && next && isValid(next.date, next.score))
      void commit(next.date, next.score, false);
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
        <div className="flex w-full flex-wrap gap-1 pl-10 sm:w-auto sm:justify-end sm:pl-0">
          <Button variant="outline" size="sm" onClick={edit}>
            {action}
          </Button>
          {project && (
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => {
                setError("");
                setMode("leave");
              }}
            >
              {t("study.plan.leave")}
            </Button>
          )}
        </div>
      </div>
      {project && today && (
        <Milestones project={project} today={today} color={bank.color} />
      )}
      <Dialog
        open={mode !== null}
        onOpenChange={(open) => {
          if (open) return;
          flushSave();
          setMode(null);
          setError("");
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === "leave") void commit(examDate, score, true);
              else flushSave();
            }}
          >
            <DialogHeader>
              <DialogTitle>{dialogTitle}</DialogTitle>
              <DialogDescription>
                {mode === "leave"
                  ? t("study.plan.confirm")
                  : t("study.plan.dialogDescription")}
              </DialogDescription>
            </DialogHeader>
            {mode === "edit" && (
              <div className="grid grid-cols-2 gap-3 py-4 text-xs">
                <DatePicker
                  min={tomorrow}
                  value={examDate}
                  onChange={(value) => {
                    setDate(value);
                    scheduleSave(value, score);
                  }}
                  placeholder={t("study.plan.selectDate")}
                  className="w-full"
                />
                <Tooltip open={!!error} onOpenChange={() => {}}>
                  <TooltipTrigger>
                    <Input
                      className="w-full"
                      type="number"
                      min={1}
                      max={100}
                      step={1}
                      placeholder={t("study.plan.score")}
                      value={score}
                      onChange={(e) => {
                        setScore(e.target.value);
                        scheduleSave(examDate, e.target.value);
                      }}
                    />
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{error}</TooltipContent>
                </Tooltip>
              </div>
            )}
            {mode === "leave" && (
              <DialogFooter className="mt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMode(null);
                    setError("");
                  }}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" variant="destructive">
                  {busy ? t("study.plan.saving") : t("study.plan.leave")}
                </Button>
              </DialogFooter>
            )}
          </form>
        </DialogContent>
      </Dialog>
    </article>
  );
}
