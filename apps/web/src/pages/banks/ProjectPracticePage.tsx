import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { PracticeData } from "@/features/practice";
import {
  BookOpen,
  Check,
  Play,
  RotateCcw,
  Settings2,
  Shuffle,
  Upload,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { PageHeader } from "@/components/shared";
import { PracticeSession } from "@/features/practice";
import type { Question, QuestionType } from "@/model/mock-data";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

export function ProjectPracticePage() {
  const { t } = useTranslation();
  const { bankId } = useParams({ from: "/auth/layout/banks/$bankId" });
  const searchParams = useSearch({
    from: "/auth/layout/banks/$bankId/practice",
  });
  const navigate = useNavigate();
  const bank = useAppStore((state) =>
    state.banks.find((item) => item.id === bankId),
  );
  const allQuestions = useAppStore((state) => state.questions);
  const questions = allQuestions.filter(
    (question) => question.bankId === bankId,
  );
  const [activeSession, setActiveSession] = useState<PracticeData>();
  const [resumable, setResumable] = useState<PracticeData>();
  const [shuffleOptions, setShuffleOptions] = useState(
    () => useAppStore.getState().practice.shuffleOptions,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () =>
    api<PracticeData[]>("/practice")
      .then((items) =>
        setResumable(
          items
            .filter(
              (s) =>
                !s.planId &&
                s.bankId === bankId &&
                s.cursor < s.questions.length,
            )
            .at(-1),
        ),
      )
      .catch((e) => setError(e.message));
  useEffect(() => {
    void refresh();
  }, [bankId]);
  const [count, setCount] = useState(10);
  const [type, setType] = useState<"mixed" | QuestionType>("mixed");
  const [shuffle, setShuffle] = useState(
    () => useAppStore.getState().practice.shuffleQuestions,
  );
  const [wrongFirst, setWrongFirst] = useState(
    searchParams.mode === "mistakes",
  );
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const mode = searchParams.mode;

  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    let pool =
      type === "mixed"
        ? [...questions]
        : questions.filter((question) => question.type === type);
    if (mode === "mistakes")
      pool = pool.filter((question) => question.inMistakes);
    if (wrongFirst) pool.sort((a, b) => b.wrongCount - a.wrongCount);
    if (shuffle) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    try {
      const session = await api<PracticeData>("/practice", "POST", {
        bankId,
        ids: pool.slice(0, count).map((q) => q.id),
        shuffle,
        shuffleOptions,
      });
      setActiveSession(session);
      setSessionQuestions(session.questions);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sessionQuestions.length > 0) {
    let sessionSubtitle = t("banks.practice.sessionSubtitle", {
      n: sessionQuestions.length,
    });
    if (mode === "mistakes")
      sessionSubtitle = t("banks.practice.mistakesSubtitle");
    else if (mode === "confusables")
      sessionSubtitle = t("banks.practice.confusablesSubtitle");
    return (
      <PracticeSession
        questions={sessionQuestions}
        title={t("banks.practice.sessionTitle", {
          name: bank?.name ?? t("banks.practice.defaultBankName"),
        })}
        subtitle={sessionSubtitle}
        initialSession={activeSession}
        onExit={() => {
          setSessionQuestions([]);
          setActiveSession(undefined);
          void refresh();
          void useAppStore.getState().loadProjects();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={t("banks.practice.title")} />
      {resumable && (
        <Button
          className="mb-4"
          variant="outline"
          onClick={() => {
            setActiveSession(resumable);
            setSessionQuestions(resumable.questions);
          }}
        >
          {t("banks.practice.resume", {
            done: Object.keys(resumable.results).length,
            total: resumable.questions.length,
          })}
        </Button>
      )}
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <Card className="border-0 bg-card">
        <CardContent className="p-5 md:p-7">
          <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <BookOpen className="size-5" />
            </span>
            <div>
              <div className="text-sm font-semibold">{bank?.name}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                {t("banks.practice.availableInfo", {
                  n: questions.length,
                  total: bank?.questionCount ?? 0,
                })}
              </div>
            </div>
            <Badge variant="secondary" className="ml-auto">
              {t("banks.practice.temporary")}
            </Badge>
          </div>
          <div className="mt-7">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{t("banks.practice.count")}</span>
              <span className="text-primary">
                {t("banks.practice.countValue", { n: count })}
              </span>
            </div>
            <Slider
              min={2}
              max={20}
              step={2}
              value={count}
              onValueChange={(value) => setCount(Number(value))}
              className="mt-4 w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
              <span>{t("banks.practice.countValue", { n: 2 })}</span>
              <span>{t("banks.practice.countValue", { n: 20 })}</span>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {t("banks.practice.countHint")}
            </p>
          </div>
          <div className="mt-7">
            <div className="text-sm font-medium">
              {t("banks.practice.typeLabel")}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  "mixed",
                  "single",
                  "multiple",
                  "truefalse",
                  "blank",
                  "essay",
                ] as const
              ).map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setType(item)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs transition",
                    type === item &&
                      "border-primary bg-primary/[0.06] text-primary",
                  )}
                >
                  {type === item && <Check className="size-3.5" />}
                  {item === "mixed"
                    ? t("banks.practice.mixed")
                    : t(`question.type.${item}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setShuffle((value) => !value)}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 text-left",
                shuffle && "border-primary/30 bg-primary/[0.035]",
              )}
            >
              <Shuffle className="size-4 text-primary" />
              <div className="flex-1">
                <div className="text-xs font-medium">
                  {t("banks.practice.shuffleTitle")}
                </div>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {t("banks.practice.shuffleHint")}
                </div>
              </div>
              <span
                className={cn(
                  "relative h-5 w-9 rounded-full bg-muted transition",
                  shuffle && "bg-primary",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform",
                    shuffle && "translate-x-4",
                  )}
                />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setWrongFirst((value) => !value)}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 text-left",
                wrongFirst && "border-primary/30 bg-primary/[0.035]",
              )}
            >
              <RotateCcw className="size-4 text-primary" />
              <div className="flex-1">
                <div className="text-xs font-medium">
                  {t("banks.practice.wrongFirst")}
                </div>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {t("banks.practice.wrongFirstHint")}
                </div>
              </div>
              <span
                className={cn(
                  "relative h-5 w-9 rounded-full bg-muted transition",
                  wrongFirst && "bg-primary",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform",
                    wrongFirst && "translate-x-4",
                  )}
                />
              </span>
            </button>
          </div>
          <label className="mt-5 flex items-center gap-2 text-sm">
            <Checkbox
              checked={shuffleOptions}
              onCheckedChange={(checked) => setShuffleOptions(checked === true)}
            />
            {t("banks.practice.shuffleOptions")}
          </label>
          {questions.length === 0 ? (
            <div className="mt-7 rounded-xl border border-dashed p-6 text-center">
              <p className="text-xs text-muted-foreground">
                {t("banks.practice.empty")}
              </p>
              <Button
                variant="outline"
                className="mt-3"
                onClick={() =>
                  navigate({
                    to: "/banks/$bankId/import",
                    params: { bankId: bankId },
                  })
                }
              >
                <Upload />
                {t("banks.practice.importFirst")}
              </Button>
            </div>
          ) : (
            <Button
              size="lg"
              className="mt-7 w-full"
              disabled={busy}
              onClick={() => void start()}
            >
              <Play />
              {t("banks.practice.start")}
            </Button>
          )}
        </CardContent>
      </Card>
      <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
        <Settings2 className="size-3.5" />
        {t("banks.practice.settingsHint")}
      </div>
    </div>
  );
}
