import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { Button } from "@/components/ui/button";
import { ProjectGoal, reviewWeek } from "@/features/plan";
import { useAppStore, usePlan } from "@/model/store";

export function PlanPage() {
  const { t, i18n } = useTranslation();
  const banks = useAppStore((s) => s.banks);
  const { data, isPending, isError, refetch } = usePlan();
  if (isPending) return <LoadingSpinner size="sm" showLabel />;
  if (isError)
    return (
      <div role="alert" className="flex items-center gap-3 text-sm">
        {t("study.plan.failed")}
        <Button size="sm" variant="outline" onClick={() => void refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  const projects = new Map(data?.[0]?.projects.map((p) => [p.id, p]));
  const rows = [
    ...banks.filter((b) => projects.has(b.id)),
    ...banks.filter((b) => !projects.has(b.id) && b.questionCount > 0),
  ];
  return (
    <div className="page-enter mx-auto w-full max-w-[1080px] text-sm">
      {data?.[0] && (
        <section className="mb-7">
          <h2 className="mb-3 text-xs text-muted-foreground">
            {t("study.plan.week")}
          </h2>
          <dl className="grid grid-cols-7 border-y text-center text-xs tabular-nums">
            {reviewWeek(data[0]).map(({ date, key, count }, index) => (
              <div
                key={key}
                aria-current={index === 0 ? "date" : undefined}
                className="py-3 text-muted-foreground aria-current:font-medium aria-current:text-foreground aria-current:shadow-[inset_0_2px_currentColor]"
              >
                <dt>
                  <time
                    dateTime={key}
                    className="flex flex-col items-center justify-center gap-1 sm:flex-row sm:gap-2"
                  >
                    {date.toLocaleDateString(i18n.language, {
                      weekday: "short",
                    })}
                    <span>
                      {date.getMonth() + 1}/{date.getDate()}
                    </span>
                  </time>
                </dt>
                <dd className="mt-2 text-base">{count || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <div className="flex items-center justify-end">
        <Link
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          to="/today"
        >
          {t("study.plan.goToday")}
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
      {rows.length ? (
        <div className="nice-scrollbar mt-2 overflow-x-auto">
          <table className="w-full min-w-[52rem] border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b text-[11px] text-muted-foreground">
                <th className="w-24 py-3 pr-3 font-medium">
                  {t("study.plan.columns.join")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("study.plan.columns.bank")}
                </th>
                <th className="w-32 px-3 py-3 font-medium">
                  {t("study.plan.columns.examDate")}
                </th>
                <th className="w-36 px-3 py-3 font-medium">
                  {t("study.plan.columns.today")}
                </th>
                <th className="w-28 px-3 py-3 font-medium">
                  {t("study.plan.columns.next")}
                </th>
                <th className="w-28 px-3 py-3 font-medium">
                  {t("study.plan.columns.final")}
                </th>
                <th className="w-12 py-3 pl-3 text-right font-medium">
                  {t("study.plan.columns.edit")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((bank) => (
                <ProjectGoal
                  key={bank.id}
                  bank={bank}
                  project={projects.get(bank.id)}
                  today={data[0]?.day}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-6 text-muted-foreground">
          {t("study.plan.emptyTitle")}
        </p>
      )}
      <Link
        className="mt-5 inline-block text-xs text-muted-foreground hover:text-foreground"
        to="/banks"
      >
        {t("study.plan.manageProjects")}
      </Link>
    </div>
  );
}
