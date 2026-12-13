import { useEffect } from "react";
import { ArrowLeft, Play, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

export function BankLayout() {
  const { t } = useTranslation();
  const { bankId } = useParams();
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
          <Button className="mt-5" onClick={() => navigate("/banks")}>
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
      to: `/banks/${bank.id}`,
      end: true,
    },
    {
      label: t("banks.layout.tabQuestions"),
      to: `/banks/${bank.id}/questions`,
      end: false,
    },
    {
      label: t("banks.layout.tabImport"),
      to: `/banks/${bank.id}/import`,
      end: false,
    },
    {
      label: t("banks.layout.tabMistakes"),
      to: `/banks/${bank.id}/mistakes`,
      end: false,
    },
    {
      label: t("banks.layout.tabConfusables"),
      to: `/banks/${bank.id}/confusables`,
      end: false,
    },
  ];

  return (
    <div className="page-enter">
      <div className="flex flex-col gap-2 border-b md:flex-row md:items-center">
        <div className="nice-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                cn(
                  "relative shrink-0 px-3 py-2.5 text-xs font-medium text-muted-foreground transition hover:text-foreground",
                  isActive &&
                    "text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary",
                )
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </div>
        <div className="flex shrink-0 gap-2 pb-3 md:pb-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/banks/${bank.id}/import`)}
          >
            <Upload />
            {t("banks.layout.importAction")}
          </Button>
          <Button
            size="sm"
            onClick={() => navigate(`/banks/${bank.id}/practice`)}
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
