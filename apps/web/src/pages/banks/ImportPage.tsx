import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "@tanstack/react-router";
import {
  resolveOptionPlaceholders,
  type ImportPreview,
  type QuestionImportIssue,
} from "@cramflow/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHeader } from "@/components/shared";
import { ImportSources } from "@/features/banks";
import { translateError } from "@/lib/i18n";
import { useAppStore } from "@/model/store";
import { api } from "@/lib/api";

export function ImportPage({ mode }: { mode: "static" | "ai" }) {
  const { bankId } = useParams({ from: "/auth/layout/banks/$bankId" });
  return <BankImport key={`${bankId}-${mode}`} bankId={bankId} mode={mode} />;
}

function BankImport({
  bankId,
  mode,
}: {
  bankId: string;
  mode: "static" | "ai";
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [rows, setRows] = useState<ImportPreview[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");
  const [convertIssues, setConvertIssues] = useState<QuestionImportIssue[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    imported: number;
    skipped: number;
  } | null>(null);

  function showPreview(
    preview: ImportPreview[],
    issues: QuestionImportIssue[] = [],
  ) {
    setRows(preview);
    setConvertIssues(issues);
    setSelected(
      new Set(
        preview.filter((r) => r.question && !r.duplicate).map((r) => r.row),
      ),
    );
  }
  const confirm = async () => {
    if (busy || !selected.size) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ imported: number; skipped: number }>(
        `/projects/${bankId}/questions`,
        "POST",
        rows.filter((r) => selected.has(r.row)).map((r) => r.question),
      );
      // 服务端已确认写入：先刷新项目统计，再按需刷新题目内容
      await useAppStore.getState().loadProjects();
      await useAppStore.getState().loadQuestions();
      setResult(result);
      setRows([]);
    } catch (error) {
      setError(translateError((error as Error).message));
    } finally {
      setBusy(false);
    }
  };
  const rowLabel = (row: ImportPreview) => {
    if (!row.question)
      return t("banks.import.rowLabelInvalid", { row: row.row });
    const type = t(`question.type.${row.question.type}`);
    return row.duplicate
      ? t("banks.import.rowLabelDuplicate", { row: row.row, type })
      : t("banks.import.rowLabel", { row: row.row, type });
  };
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={t(
          mode === "ai"
            ? "banks.layout.tabImportAi"
            : "banks.layout.tabImportStatic",
        )}
      />
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {result && (
        <div className="flex flex-col items-start gap-5 border-t py-8">
          <h2 className="text-lg font-medium">{t("banks.import.done")}</h2>
          <p className="text-sm">
            {t("banks.import.resultSummary", {
              imported: result.imported,
              skipped: result.skipped,
            })}
          </p>
          <Button
            onClick={() =>
              navigate({ to: "/banks/$bankId/questions", params: { bankId } })
            }
          >
            {t("banks.import.viewQuestions")}
            <ArrowRight data-icon="inline-end" />
          </Button>
          <Button variant="outline" onClick={() => setResult(null)}>
            {t("banks.import.continue")}
          </Button>
        </div>
      )}
      {!result && (
        <div hidden={rows.length > 0}>
          <ImportSources bankId={bankId} mode={mode} onPreview={showPreview} />
        </div>
      )}
      {!result && rows.length > 0 && (
        <div className="flex flex-col gap-4">
          <p className="text-sm">
            {t("banks.import.previewSummary", {
              total: rows.length,
              selected: selected.size,
            })}
          </p>
          {convertIssues.length > 0 && (
            <div role="status" className="flex flex-col gap-1 text-xs">
              <p className="text-destructive">
                {t("banks.import.partialErrors", {
                  n: convertIssues.length,
                })}
              </p>
              <ul className="flex flex-col gap-1 text-muted-foreground">
                {convertIssues.map((issue) => (
                  <li key={issue.row}>
                    {t("banks.import.partialErrorRow", {
                      row: issue.row,
                      errors: issue.errors
                        .map(translateError)
                        .join(t("banks.import.answerSeparator")),
                    })}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="divide-y border-y">
            {rows.map((row) => (
              <label key={row.row} className="flex gap-3 py-4">
                <Checkbox
                  className="mt-1"
                  checked={selected.has(row.row)}
                  disabled={busy || !row.question || row.duplicate}
                  onCheckedChange={() =>
                    setSelected((old) => {
                      const next = new Set(old);
                      if (next.has(row.row)) next.delete(row.row);
                      else next.add(row.row);
                      return next;
                    })
                  }
                />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="text-xs text-muted-foreground">
                    {rowLabel(row)}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap">
                    {row.question?.stem}
                  </p>
                  {row.question?.options.map((option, i) => (
                    <p
                      key={String.fromCharCode(65 + i)}
                      className="mt-1 text-xs text-muted-foreground"
                    >
                      {String.fromCharCode(65 + i)}. {option}
                    </p>
                  ))}
                  {row.question && (
                    <p className="mt-2 text-xs">
                      {t("banks.import.answerLabel", {
                        answers: row.question.answer.join(
                          t("banks.import.answerSeparator"),
                        ),
                      })}
                      <br />
                      {t("banks.import.explanationLabel", {
                        explanation:
                          resolveOptionPlaceholders(row.question.explanation) ||
                          t("common.none"),
                      })}
                    </p>
                  )}
                  {[...new Set(row.errors)].map((message) => (
                    <p key={message} className="mt-1 text-xs text-destructive">
                      {translateError(message)}
                    </p>
                  ))}
                </div>
              </label>
            ))}
          </div>
          <div className="flex justify-between">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setRows([]);
                setError("");
              }}
            >
              <ArrowLeft data-icon="inline-start" />
              {t("banks.import.backToEdit")}
            </Button>
            <Button disabled={busy || !selected.size} onClick={confirm}>
              <Check data-icon="inline-start" />
              {busy
                ? t("banks.import.saving")
                : t("banks.import.confirm", { n: selected.size })}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
