import { DailyProjects } from "@/features/plan";
import { usePlan } from "@/model/store";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

export function TodayPage() {
  const { t } = useTranslation();
  const { data, isPending, isError, refetch } = usePlan();
  if (isPending) return <LoadingSpinner size="sm" showLabel />;
  if (isError && !data)
    return (
      <div className="flex items-center gap-3 text-sm" role="alert">
        {t("study.plan.failed")}
        <Button size="sm" variant="outline" onClick={() => void refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  return (
    <DailyProjects
      day={data?.[0]}
      failed={isError}
      reload={() => refetch({ throwOnError: true })}
    />
  );
}
