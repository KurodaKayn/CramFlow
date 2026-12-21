import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Upload } from "lucide-react";
import { translateError } from "@/lib/i18n";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "@tanstack/react-router";
import {
  previewQuestions,
  resolveOptionPlaceholders,
  screenshotSchema,
  type ImportPreview,
  type QuestionImportIssue,
  type Screenshot,
} from "@cramflow/shared";
import { labelFrom } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared";
import { models, convert, type Model } from "@/lib/models";
import { useAppStore } from "@/model/store";
import { api } from "@/lib/api";

const example = JSON.stringify(
  [
    {
      type: "single",
      stem: "What is the default port for HTTP?",
      options: ["80", "443", "22"],
      answer: ["A"],
      explanation: "HTTP listens on port 80 by default; HTTPS uses 443.",
      tags: ["Network"],
      difficulty: "easy",
    },
  ],
  null,
  2,
);
export function ImportPage() {
  const { t } = useTranslation();
  const { bankId } = useParams({ from: "/auth/layout/banks/$bankId" });
  const navigate = useNavigate();
  const existing = useAppStore((state) => state.questions);
  const [text, setText] = useState("");
  const [format, setFormat] = useState<"json" | "csv">("json");
  const [rows, setRows] = useState<ImportPreview[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");
  const [convertIssues, setConvertIssues] = useState<QuestionImportIssue[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    imported: number;
    skipped: number;
  } | null>(null);
  const [configs, setConfigs] = useState<Model[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [aiConfigId, setAiConfigId] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const previewVersion = useRef(0);
  useEffect(() => {
    const load = async () => {
      try {
        const configs = await models(useAppStore.getState().owner);
        setConfigs(configs);
        setAiConfigId(configs[0]?.id ?? "");
      } catch (error) {
        setError(translateError((error as Error).message));
      }
    };
    void load();
  }, []);
  const [image, setImage] = useState<Screenshot>();
  const convertWithAi = async () => {
    if (!aiConfigId || (!image && !text.trim()) || aiBusy) return;
    setAiBusy(true);
    const requestVersion = ++previewVersion.current;
    setError("");
    setConvertIssues([]);
    try {
      const converted = await convert(
        configs.find((c) => c.id === aiConfigId)!,
        text,
        image,
      );
      const convertedText = JSON.stringify(converted.questions, null, 2);
      const preview = previewQuestions(
        convertedText,
        "json",
        existing.filter((q) => q.bankId === bankId),
      );
      if (requestVersion !== previewVersion.current) return;
      setImage(undefined);
      setText(convertedText);
      setFormat("json");
      setRows(preview);
      setConvertIssues(converted.errors ?? []);
      setSelected(
        new Set(
          preview.filter((r) => r.question && !r.duplicate).map((r) => r.row),
        ),
      );
    } catch (error) {
      setError(translateError((error as Error).message));
    } finally {
      setAiBusy(false);
    }
  };
  const parse = () => {
    previewVersion.current++;
    try {
      const preview = previewQuestions(
        text,
        format,
        existing.filter((q) => q.bankId === bankId),
      );
      setRows(preview);
      setConvertIssues([]);
      setSelected(
        new Set(
          preview.filter((r) => r.question && !r.duplicate).map((r) => r.row),
        ),
      );
      setError("");
      setResult(null);
    } catch (error) {
      setError(translateError((error as Error).message));
      setRows([]);
    }
  };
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
      <PageHeader title={t("banks.import.title")} />
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {result && (
        <div className="space-y-5 border-t py-8">
          <h2 className="text-lg font-medium">{t("banks.import.done")}</h2>
          <p className="text-sm">
            {t("banks.import.resultSummary", {
              imported: result.imported,
              skipped: result.skipped,
            })}
          </p>
          <Button
            onClick={() =>
              navigate({
                to: "/banks/$bankId/questions",
                params: { bankId: bankId },
              })
            }
          >
            {t("banks.import.viewQuestions")}
            <ArrowRight />
          </Button>
          <Button variant="outline" onClick={() => setResult(null)}>
            {t("banks.import.continue")}
          </Button>
        </div>
      )}
      {!result && !rows.length && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Select
              itemToStringLabel={labelFrom(
                configs.map((c) => ({
                  value: c.id,
                  label: `${c.model} · ${c.storage} · ${c.id.slice(0, 6)}`,
                })),
              )}
              value={aiConfigId}
              onValueChange={(v) => v && setAiConfigId(v)}
              disabled={aiBusy || !configs.length}
            >
              <SelectTrigger
                aria-label={t("banks.import.modelAria")}
                className="max-w-full text-xs"
              >
                <SelectValue
                  placeholder={
                    !configs.length ? t("banks.import.noModels") : undefined
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {configs.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.model} · {c.storage} · {c.id.slice(0, 6)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              disabled={!aiConfigId || aiBusy || extracting}
              onClick={() => void convertWithAi()}
            >
              {aiBusy ? t("banks.import.aiBusy") : t("banks.import.aiConvert")}
            </Button>
            <Select
              itemToStringLabel={labelFrom([
                { value: "json", label: "JSON" },
                { value: "csv", label: "CSV" },
              ])}
              disabled={!!image || aiBusy}
              value={format}
              onValueChange={(v) => {
                previewVersion.current++;
                setFormat(v as "json" | "csv");
              }}
            >
              <SelectTrigger aria-label={t("banks.import.formatAria")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="json">JSON</SelectItem>
                <SelectItem value="csv">CSV</SelectItem>
              </SelectContent>
            </Select>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
              <Upload className="size-4" />
              {extracting
                ? t("banks.import.extracting")
                : t("banks.import.fileHint")}
              <input
                type="file"
                className="sr-only"
                disabled={extracting || aiBusy}
                accept=".json,.csv,image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  previewVersion.current++;
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  setImage(undefined);
                  setRows([]);
                  if (file.size > 5_000_000) {
                    setError(t("import.too_large"));
                    return;
                  }
                  try {
                    setExtracting(true);
                    const version = previewVersion.current;
                    if (file.type.startsWith("image/")) {
                      const data = await new Promise<string>(
                        (resolve, reject) => {
                          const reader = new FileReader();
                          reader.onload = () =>
                            resolve(String(reader.result).split(",")[1]);
                          reader.onerror = () => reject(reader.error);
                          reader.readAsDataURL(file);
                        },
                      );
                      if (version !== previewVersion.current) return;
                      const parsed = screenshotSchema.safeParse({
                        type: file.type,
                        data,
                      });
                      if (!parsed.success)
                        throw new Error(t("banks.import.fileHint"));
                      setImage(parsed.data);
                      setError("");
                      return;
                    }
                    if (!/\.(json|csv)$/i.test(file.name))
                      throw new Error(t("banks.import.fileHint"));
                    const extracted = await file.text();
                    if (version !== previewVersion.current) return;
                    if (!extracted.trim())
                      throw new Error(t("banks.import.noText"));
                    setText(extracted);
                    setFormat(/\.csv$/i.test(file.name) ? "csv" : "json");
                    setError("");
                  } catch (e) {
                    setError(translateError((e as Error).message));
                  } finally {
                    setExtracting(false);
                  }
                }}
              />
            </label>
          </div>
          <p className="text-xs leading-6 text-muted-foreground">
            {t("banks.import.fieldsHint")}
          </p>
          {image ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                {t("banks.import.imageNotice")}
                <Button
                  variant="outline"
                  disabled={aiBusy}
                  onClick={() => setImage(undefined)}
                >
                  {t("banks.import.removeImage")}
                </Button>
              </div>
              <img
                className="max-h-80 max-w-full object-contain"
                alt={t("banks.import.imageAlt")}
                src={`data:${image.type};base64,${image.data}`}
              />
            </div>
          ) : (
            <>
              <Textarea
                aria-label={t("banks.import.contentAria")}
                value={text}
                onChange={(e) => {
                  previewVersion.current++;
                  setRows([]);
                  setText(e.target.value);
                }}
                placeholder={example}
                className="min-h-80 bg-background p-4 font-mono text-xs leading-6"
              />
              <div className="flex justify-end">
                <Button onClick={parse}>
                  {t("banks.import.validate")}
                  <ArrowRight />
                </Button>
              </div>
            </>
          )}
        </div>
      )}
      {!result && rows.length > 0 && (
        <div className="space-y-4">
          <p className="text-sm">
            {t("banks.import.previewSummary", {
              total: rows.length,
              selected: selected.size,
            })}
          </p>
          {convertIssues.length > 0 && (
            <div role="status" className="space-y-1 text-xs">
              <p className="text-destructive">
                {t("banks.import.partialErrors", {
                  n: convertIssues.length,
                })}
              </p>
              <ul className="space-y-1 text-muted-foreground">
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
                  disabled={!row.question || row.duplicate}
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
                    <p key={i} className="mt-1 text-xs text-muted-foreground">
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
                  {row.errors.map((message, i) => (
                    <p key={i} className="mt-1 text-xs text-destructive">
                      {translateError(message)}
                    </p>
                  ))}
                </div>
              </label>
            ))}
          </div>
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setRows([])}>
              <ArrowLeft />
              {t("banks.import.backToEdit")}
            </Button>
            <Button disabled={busy || !selected.size} onClick={confirm}>
              <Check />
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
