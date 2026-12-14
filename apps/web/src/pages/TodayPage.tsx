import { useEffect, useState } from "react";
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
  const { banks, questions, refresh, loadQuestions } = useAppStore();
  const { data: planDays, isPending } = usePlan();
  const today = planDays?.[0];
  const [active, start] = useState<Question[]>([]);
  const [error, setError] = useState("");
  const byId = new Map(questions.map((q) => [q.id, q]));
  // 题目按需加载：只拉需要的题干内容，计划本身来自服务端
  const rows = (today?.queue ?? []).flatMap((item) => {
    const question = byId.get(item.id);
    return question ? [{ question, isNew: item.isNew }] : [];
  });
  const queue = rows.map((row) => row.question);
  useEffect(() => {
    void (async () => {
      try {
        await loadQuestions();
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [loadQuestions]);
  async function refreshPlan() {
    try {
      await refresh();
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
        onExit={refreshPlan}
      />
    );
  return (
    <div className="page-enter">
      <PageHeader title={t("study.today.title")} />
      {error ? (
        <Button onClick={refreshPlan}>
          {t("study.today.errorRetry", { error })}
        </Button>
      ) : (
        <>
          <section className="bg-muted p-6 rounded-lg">
            {isPending ? (
              // 计划在服务端推演，返回前不展示「暂无待练」以免误导
              <p className="text-xs text-muted-foreground">
                {t("common.loading")}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs">
                    {t("study.today.progress", {
                      done: today?.completed ?? 0,
                      minutes: Math.ceil(queue.length * 1.5),
                    })}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate("/plan")}
                  >
                    <CalendarDays />
                    {t("study.today.reviewPlan")}
                  </Button>
                </div>
                <h2 className="text-2xl my-4">
                  {queue.length
                    ? t("study.today.queueHeading", {
                        n: queue.length,
                        fresh: rows.filter((row) => row.isNew).length,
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
                    disabled={!rows.some((row) => !row.isNew)}
                    onClick={() =>
                      start(
                        rows.flatMap((row) =>
                          row.isNew ? [] : [row.question],
                        ),
                      )
                    }
                  >
                    {t("study.today.reviewOnly")}
                  </Button>
                </div>
              </>
            )}
          </section>
          {(isPending ? [] : (today?.projects ?? [])).map((p) => {
            const b = banks.find((bank) => bank.id === p.id);
            if (!b) return null;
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
