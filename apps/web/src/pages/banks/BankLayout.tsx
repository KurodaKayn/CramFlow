import { useEffect } from "react";
import { ArrowLeft, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAppStore } from "@/model/store";

export function BankLayout() {
  const { t } = useTranslation();
  const { bankId } = useParams({ from: "/auth/layout/banks/$bankId" });
  const navigate = useNavigate();
  const bank = useAppStore((state) =>
    state.banks.find((item) => item.id === bankId),
  );
  const loadQuestions = useAppStore((state) => state.loadQuestions);
  // 题库子页面都要读题目内容，进入项目时按需加载一次
  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  if (!bank) {
    return (
      <Card className="mx-auto mt-16 max-w-lg text-center">
        <CardContent className="p-10">
          <h1 className="text-lg font-semibold">
            {t("banks.layout.notFound")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("banks.layout.notFoundHint")}
          </p>
          <Button className="mt-5" onClick={() => navigate({ to: "/banks" })}>
            <ArrowLeft />
            {t("banks.layout.backToList")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const tabs = [
    {
      label: t("banks.layout.tabOverview"),
      to: "/banks/$bankId",
      end: true,
    },
    {
      label: t("banks.layout.tabQuestions"),
      to: "/banks/$bankId/questions",
      end: false,
    },
    {
      label: t("banks.layout.tabImportStatic"),
      to: "/banks/$bankId/import",
      end: true,
    },
    {
      label: t("banks.layout.tabImportAi"),
      to: "/banks/$bankId/import/ai",
      end: true,
    },
    {
      label: t("banks.layout.tabMistakes"),
      to: "/banks/$bankId/mistakes",
      end: false,
    },
    {
      label: t("banks.layout.tabConfusables"),
      to: "/banks/$bankId/confusables",
      end: false,
    },
  ] as const;

  return (
    <div className="page-enter">
      <div className="flex flex-col gap-2 border-b md:flex-row md:items-center">
        <div className="nice-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              params={{ bankId }}
              activeOptions={{ exact: tab.end, includeSearch: false }}
              className="relative shrink-0 px-3 py-2.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
              activeProps={{
                className:
                  "text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary",
              }}
            >
              {tab.label}
            </Link>
          ))}
        </div>
        <div className="flex shrink-0 pb-3 md:pb-2">
          <Button
            size="sm"
            onClick={() =>
              navigate({
                to: "/banks/$bankId/practice",
                params: { bankId: bank.id },
              })
            }
          >
            <Play />
            {t("banks.layout.practiceAction")}
          </Button>
        </div>
      </div>
      <div className="mt-5">
        <Outlet />
      </div>
    </div>
  );
}
