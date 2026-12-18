import { useState } from "react";
import { ArrowRight, CheckCircle2, RotateCcw, Settings2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader, ProgressBar } from "@/components/shared";
import { labelFrom } from "@/lib/utils";
import { useAppStore } from "@/model/store";

export function MistakesPage() {
  const { t } = useTranslation();
  const { bankId } = useParams({ from: "/auth/layout/banks/$bankId" });
  const navigate = useNavigate();
  const allQuestions = useAppStore((state) => state.questions);
  const questions = allQuestions.filter(
    (question) => question.bankId === bankId,
  );
  const threshold = useAppStore((state) => state.wrongThreshold);
  const setThreshold = useAppStore((state) => state.setWrongThreshold);
  const { q: query = "" } = useSearch({
    from: "/auth/layout/banks/$bankId/mistakes",
  });
  const setQuery = (q: string) =>
    void navigate({
      to: "/banks/$bankId/mistakes",
      params: { bankId },
      search: { q: q || undefined },
      replace: true,
      resetScroll: false,
    });
  const [notice, setNotice] = useState("");
  const thresholdOptions = [1, 2, 3, 4].map((n) => ({
    value: n,
    label: t("banks.mistakes.streakOption", { n }),
  }));
  const mistakes = questions.filter(
    (question) => question.inMistakes && question.stem.includes(query),
  );

  return (
    <div>
      <PageHeader title={t("banks.mistakes.title")} />
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-3 text-xs text-primary">
          <CheckCircle2 className="size-4" />
          {notice}
          <button
            type="button"
            className="ml-auto"
            onClick={() => setNotice("")}
          >
            {t("common.close")}
          </button>
        </div>
      )}
      <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_280px]">
        <Card className="border-0 ring-border/80">
          <CardContent className="flex flex-wrap items-center gap-4 p-4">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("banks.mistakes.searchPlaceholder")}
              className="h-9 min-w-0 flex-1 text-xs"
            />
            <span className="text-xs text-muted-foreground">
              {t("banks.mistakes.count", { n: mistakes.length })}
            </span>
            <Button
              size="sm"
              onClick={() =>
                navigate({
                  to: "/banks/$bankId/practice",
                  params: { bankId: bankId },
                  search: { mode: "mistakes" },
                })
              }
              disabled={mistakes.length === 0}
            >
              <RotateCcw />
              {t("banks.mistakes.start")}
            </Button>
          </CardContent>
        </Card>
        <Card className="border-0 ring-border/80">
          <CardContent className="flex items-center gap-3 p-4">
            <Settings2 className="size-4 text-primary" />
            <span className="text-xs">{t("banks.mistakes.threshold")}</span>
            <Select
              value={String(threshold)}
              onValueChange={(v) => {
                if (!v) return;
                void setThreshold(Number(v))
                  .then(() => setNotice(t("banks.mistakes.thresholdSaved")))
                  .catch((error) => setNotice(error.message));
              }}
              itemToStringLabel={labelFrom(thresholdOptions)}
            >
              <SelectTrigger className="ml-auto w-auto">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {thresholdOptions.map((o) => (
                  <SelectItem key={o.value} value={String(o.value)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </div>
      <div className="space-y-3">
        {mistakes.map((question) => (
          <Card key={question.id} className="border-0 ring-border/80">
            <CardContent className="p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {t(`question.type.${question.type}`)}
                    </Badge>
                    <Badge
                      variant={
                        question.status === "high_risk"
                          ? "destructive"
                          : "outline"
                      }
                    >
                      {t(`question.status.${question.status}`)}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      {t("banks.mistakes.wrongCount", {
                        n: question.wrongCount,
                      })}
                    </span>
                  </div>
                  <h2 className="mt-3 text-sm leading-6 font-medium">
                    {question.stem}
                  </h2>
                  <div className="mt-2 flex gap-2 text-[10px] text-muted-foreground">
                    {question.tags.join(" · ")}
                  </div>
                </div>
                <div className="w-full md:w-56">
                  <div className="mb-2 flex justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      {t("banks.mistakes.streakProgress")}
                    </span>
                    <span>
                      {Math.min(question.correctStreak, threshold)} /{" "}
                      {threshold}
                    </span>
                  </div>
                  <ProgressBar
                    value={(question.correctStreak / threshold) * 100}
                  />
                  <div className="mt-4 flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        navigate({
                          to: "/banks/$bankId/practice",
                          params: { bankId: bankId },
                          search: { mode: "mistakes" },
                        })
                      }
                    >
                      {t("banks.mistakes.practice")}
                      <ArrowRight />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {mistakes.length === 0 && (
          <Card>
            <CardContent className="py-16 text-center">
              <CheckCircle2 className="mx-auto size-9 text-primary" />
              <h2 className="mt-3 text-sm font-semibold">
                {t("banks.mistakes.emptyTitle")}
              </h2>
              <p className="mt-2 text-xs text-muted-foreground">
                {t("banks.mistakes.emptyHint")}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
