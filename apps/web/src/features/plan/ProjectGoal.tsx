import { useRef, useState } from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BankMark, ProgressBar } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  const goalKey = `${useAppStore.getState().owner}:${bank.id}`;
  const pendingGoal = useAppStore((s) => s.pendingGoals.get(goalKey));
  const joined = pendingGoal ? !!pendingGoal.examDate : !!bank.planId;
  const joinLabel = t(joined ? "study.plan.rejoin" : "study.plan.join");
  let dialogTitle = t(
    project ? "study.plan.editTitle" : "study.plan.joinTitle",
  );
  if (mode === "leave") dialogTitle = t("study.plan.leaveTitle");
  const isValid = (date: string, value: string) =>
    planGoalSchema(dateKey(new Date())).safeParse({
      examDate: date,
      targetScore: value,
    }).success;
  const total = project ? project.completed + project.remaining : 0;
  const daysLeft =
    project && today
      ? differenceInCalendarDays(parseISO(project.targetDate), parseISO(today))
      : 0;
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
    <tr className="border-b last:border-0">
      <td className="py-4 pr-3 text-center align-middle">
        <Tooltip>
          <TooltipTrigger
            render={
              <Checkbox
                className="mx-auto"
                checked={joined}
                aria-label={joined ? t("study.plan.leaveTitle") : joinLabel}
                onCheckedChange={(checked) => {
                  if (checked) edit();
                  else {
                    setError("");
                    setMode("leave");
                  }
                }}
              />
            }
          />
          <TooltipContent>
            {joined ? t("study.plan.leave") : joinLabel}
          </TooltipContent>
        </Tooltip>
      </td>
      <td className="px-3 py-4 align-middle">
        <div className="flex items-center gap-3">
          <BankMark icon={bank.icon} color={bank.color} size="sm" />
          <div className="min-w-0">
            <Tooltip>
              <TooltipTrigger>
                <h3 className="truncate font-medium">{bank.name}</h3>
              </TooltipTrigger>
              <TooltipContent>{bank.name}</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </td>
      <td className="px-3 py-4 align-middle">
        {project ? bank.targetScore : "—"}
      </td>
      <td className="px-3 py-4 align-middle">
        {project ? (
          <>
            <div>{project.targetDate}</div>
            {daysLeft > 0 && (
              <div className="mt-1 text-[11px] text-muted-foreground">
                {t("study.plan.countdown", { count: daysLeft })}
              </div>
            )}
          </>
        ) : (
          "—"
        )}
      </td>
      <td className="px-3 py-4 align-middle">
        {project ? (
          <div className="space-y-1.5">
            {total ? (
              <div className="flex items-center gap-2">
                <span>
                  {project.completed} / {total}
                </span>
                <ProgressBar
                  className="w-14"
                  value={(project.completed / total) * 100}
                  color={bank.color}
                />
              </div>
            ) : (
              <span>{t("study.today.idle")}</span>
            )}
            <p className="text-[11px] text-muted-foreground">
              {t(`study.plan.phase.${project.phase}`)}
            </p>
          </div>
        ) : (
          "—"
        )}
      </td>
      <td className="px-3 py-4 align-middle">
        {project ? (project.nextDate ?? t("study.plan.unknown")) : "—"}
      </td>
      <td className="px-3 py-4 align-middle">
        {project ? project.finalDate : "—"}
      </td>
      <td className="py-4 pl-3 text-right align-middle">
        {project && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("study.plan.edit")}
                  onClick={edit}
                >
                  <Pencil className="size-3.5" />
                </Button>
              }
            />
            <TooltipContent>{t("study.plan.edit")}</TooltipContent>
          </Tooltip>
        )}
      </td>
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
    </tr>
  );
}
