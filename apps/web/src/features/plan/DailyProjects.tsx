import { useState } from "react";
import { ArrowRight, CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { parseISO } from "date-fns";
import { BankMark, ProgressBar } from "@/components/shared";
import { practiceOrder } from "./schedule";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PracticeSession, type PracticeData } from "@/features/practice";
import { api } from "@/lib/api";
import type { PlanDay } from "@/lib/queries";
import { useAppStore } from "@/model/store";

const batchSize = 500;

export function DailyProjects({
  day,
  failed,
  reload,
}: {
  day?: PlanDay;
  failed: boolean;
  reload: () => Promise<unknown>;
}) {
  const { t, i18n } = useTranslation();
  const banks = useAppStore((s) => s.banks);
  const refresh = useAppStore((s) => s.refresh);
  const [active, setActive] = useState<PracticeData>();
  const [starting, setStarting] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<"start" | "refresh">();
  const [fallbackDate] = useState(() => new Date());
  const projects = practiceOrder(day?.projects ?? []);
  const byId = new Map(banks.map((b) => [b.id, b]));
  async function start(bankId: string) {
    if (!day || starting) return;
    setStarting(bankId);
    setError(undefined);
    try {
      // 只在开始时取本项目的首批题目，退出后以服务端剩余队列为准。
      const ids = day.queue
        .filter((q) => q.bankId === bankId)
        .slice(0, batchSize)
        .map((q) => q.id);
      if (!ids.length) {
        setError("start");
        return;
      }
      const session = await api<PracticeData>("/practice", "POST", {
        bankId,
        ids,
        daily: true,
        offset: -new Date().getTimezoneOffset(),
      });
      if (session.questions.length) setActive(session);
      else setError("start");
    } catch {
      setError("start");
    } finally {
      setStarting(undefined);
    }
  }
  async function sync() {
    setActive(undefined);
    setRefreshing(true);
    try {
      await refresh();
      await reload();
      setError(undefined);
    } catch {
      setError("refresh");
    } finally {
      setRefreshing(false);
    }
  }
  if (active)
    return (
      <PracticeSession
        daily
        initialSession={active}
        questions={active.questions}
        title={byId.get(active.bankId)?.name ?? t("study.today.title")}
        subtitle={t("common.questions", { n: active.questions.length })}
        onExit={sync}
      />
    );
  if (refreshing) return <LoadingSpinner size="sm" showLabel />;
  const total = day ? day.completed + day.queue.length : 0;
  const blocked =
    failed || error === "refresh" || projects.some((p) => !byId.has(p.id));
  return (
    <div className="page-enter mx-auto w-full max-w-[1080px] text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <time
          dateTime={day?.day}
          className="text-base font-medium tabular-nums"
        >
          {(day ? parseISO(day.day) : fallbackDate).toLocaleDateString(
            i18n.language,
            { month: "long", day: "numeric", weekday: "long" },
          )}
        </time>
        <Link
          to="/plan"
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          {t("study.today.reviewPlan")}
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
      {(blocked || error) && (
        <div
          role="alert"
          className="flex items-center gap-3 py-4 text-muted-foreground"
        >
          {t(blocked ? "study.plan.failed" : "study.today.startFailed")}
          <Button
            variant="outline"
            size="sm"
            disabled={!!starting}
            onClick={sync}
          >
            {t("common.retry")}
          </Button>
        </div>
      )}
      {!blocked && (
        <>
          {day && total > 0 && (
            <div className="pt-5 pb-2">
              <div className="mb-2 flex justify-between text-xs tabular-nums text-muted-foreground">
                <span>{t("study.plan.today")}</span>
                <span>
                  {day.completed} / {t("common.questions", { n: total })}
                </span>
              </div>
              <ProgressBar value={(100 * day.completed) / total} />
            </div>
          )}
          {!projects.length ? (
            <p className="py-6 text-muted-foreground">
              {t("study.today.empty")}
            </p>
          ) : (
            !day?.queue.length && (
              <p role="status" className="py-4 text-muted-foreground">
                {t(day?.completed ? "study.today.allDone" : "study.today.idle")}
              </p>
            )
          )}
          {projects.map((project, index) => {
            const bank = byId.get(project.id);
            if (!bank) return null;
            const { completed, remaining } = project;
            return (
              <div
                key={bank.id}
                className="flex items-center gap-3 border-b py-5"
              >
                <BankMark size="sm" icon={bank.icon} color={bank.color} />
                <div className="min-w-0 flex-1">
                  <Tooltip>
                    <TooltipTrigger>
                      <h3 className="truncate font-medium">{bank.name}</h3>
                    </TooltipTrigger>
                    <TooltipContent>{bank.name}</TooltipContent>
                  </Tooltip>
                  <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                    {t(`study.plan.phase.${project.phase}`)} ·{" "}
                    {t("study.today.progress", { completed, remaining })}
                    {remaining > batchSize &&
                      ` · ${t("study.today.batch", { n: batchSize })}`}
                  </p>
                </div>
                {remaining > 0 ? (
                  <Button
                    variant={index === 0 ? "default" : "ghost"}
                    size="sm"
                    disabled={!!starting}
                    onClick={() => void start(bank.id)}
                  >
                    {starting === bank.id ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      t(completed ? "study.today.resume" : "study.today.start")
                    )}
                  </Button>
                ) : (
                  <span className="flex max-w-28 items-center gap-1 text-right text-xs text-muted-foreground sm:max-w-none">
                    {!!completed && <CircleCheck className="size-3.5" />}
                    {t(completed ? "study.today.done" : "study.today.idle")}
                  </span>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
