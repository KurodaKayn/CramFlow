import { useState } from "react";
import { CalendarDays, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BankMark, PageHeader } from "@/components/shared";
import { PracticeSession } from "@/features/practice";
import { useAppStore, usePlan } from "@/model/store";
import type { Question } from "@/model/mock-data";
export function TodayPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { banks, questions, dailyMinutes, loadProjects } = useAppStore();
  const [plan] = usePlan();
  const [active, start] = useState<Question[]>([]);
  const [error, setError] = useState("");
  const byId = new Map(questions.map((q) => [q.id, q]));
  const queue = plan.queue.map((q) => byId.get(q.id)!);
  async function refresh() {
    try {
      await loadProjects();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      start([]);
    }
  }
  if (active.length)
    return (
      <PracticeSession
        daily
        questions={active}
        title={t("study.today.sessionTitle")}
        subtitle={t("study.today.sessionSubtitle", { n: active.length })}
        onExit={refresh}
      />
    );
  return (
    <div className="page-enter">
      <PageHeader
        title={t("study.today.title")}
        description={t("study.today.description", {
          day: plan.day,
          minutes: dailyMinutes,
        })}
        actions={
          <Button variant="outline" onClick={() => navigate("/plan")}>
            <CalendarDays />
            {t("study.today.reviewPlan")}
          </Button>
        }
      />
      {error ? (
        <Button onClick={refresh}>
          {t("study.today.errorRetry", { error })}
        </Button>
      ) : (
        <>
          <section className="bg-muted p-6 rounded-lg">
            <p className="text-xs">
              {t("study.today.progress", {
                done: plan.completed,
                minutes: Math.ceil(queue.length * 1.5),
              })}
            </p>
            <h2 className="text-2xl my-4">
              {queue.length
                ? t("study.today.queueHeading", {
                    n: queue.length,
                    fresh: plan.queue.filter((q) => q.isNew).length,
                  })
                : t("study.today.emptyQueue")}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!queue.length} onClick={() => start(queue)}>
                <Play />
                {t("study.today.startToday")}
              </Button>
              <Button
                variant="outline"
                disabled={!plan.queue.some((q) => !q.isNew)}
                onClick={() =>
                  start(queue.filter((_, i) => !plan.queue[i].isNew))
                }
              >
                {t("study.today.reviewOnly")}
              </Button>
            </div>
          </section>
          {plan.projects.map((p) => {
            const b = banks.find((b) => b.id === p.id)!;
            return (
              <div
                key={p.id}
                className="flex items-center gap-4 border-b py-5 text-sm"
              >
                <BankMark name={b.name} color={b.color} />
                <div className="flex-1">
                  {b.name}
                  <p className="text-muted-foreground text-xs">
                    {t("study.today.projectProgress", {
                      completed: p.completed,
                      remaining: p.remaining,
                    })}
                  </p>
                </div>
                <Button
                  variant="outline"
                  disabled={!p.remaining}
                  onClick={() => start(queue.filter((q) => q.bankId === p.id))}
                >
                  {t("study.today.practiceProject")}
                </Button>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
