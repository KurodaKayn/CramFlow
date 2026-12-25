import { useEffect, useRef, useState } from "react";
import { ArrowRight, Download, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  previewQuestions,
  questionSchema,
  questionsCsv,
  screenshotSchema,
  type ImportPreview,
  type QuestionImportIssue,
  type QuestionInput,
  type Screenshot,
} from "@cramflow/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import chaoxingLogo from "@/assets/chaoxing-logo.svg";
import { translateError } from "@/lib/i18n";
import { models, convert, type Model } from "@/lib/models";
import { labelFrom } from "@/lib/utils";
import { useAppStore } from "@/model/store";
import { aiFileTypes, extractDocumentText } from "./import-document";

const example: QuestionInput[] = [
  {
    type: "single",
    stem: "What is the default port for HTTP?",
    options: ["80", "443", "22"],
    answer: ["A"],
    explanation: "HTTP listens on port 80 by default; HTTPS uses 443.",
    tags: ["Network"],
    difficulty: "easy",
  },
];
const templates = {
  json: JSON.stringify(example, null, 2),
  csv: questionsCsv(example),
};
const formats = [
  { value: "json", label: "JSON" },
  { value: "csv", label: "CSV" },
] as const;

type SourceProps = {
  bankId: string;
  mode: "static" | "ai";
  onPreview: (rows: ImportPreview[], issues?: QuestionImportIssue[]) => void;
};

export function ImportSources({ bankId, mode, onPreview }: SourceProps) {
  const { t } = useTranslation();
  const isStatic = mode === "static";
  const [format, setFormat] = useState<keyof typeof templates>("json");
  const [structured, setStructured] = useState("");
  const [source, setSource] = useState("");
  const [image, setImage] = useState<Screenshot>();
  const [converted, setConverted] = useState<string>();
  const [configs, setConfigs] = useState<Model[]>([]);
  const [modelId, setModelId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"file" | "ai" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const model = configs.find((c) => c.id === modelId);
  const owner = useAppStore((s) => s.owner);
  const questions = useAppStore((s) => s.questions);
  const bankQuestions = questions.filter((q) => q.bankId === bankId);
  const bankName = useAppStore(
    (s) => s.banks.find((bank) => bank.id === bankId)?.name,
  );
  useEffect(() => {
    if (isStatic) return;
    let active = true;
    async function load() {
      try {
        const list = await models(owner);
        if (!active) return;
        setConfigs(list);
        setModelId((id) =>
          list.some((c) => c.id === id) ? id : (list[0]?.id ?? ""),
        );
      } catch (err) {
        if (active) setError(translateError((err as Error).message));
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [isStatic, owner]);

  async function readFile(file: File) {
    setError("");
    setBusy("file");
    try {
      if (file.size > 5_000_000) throw new Error("import.too_large");
      if (isStatic) {
        if (!/\.(json|csv)$/i.test(file.name))
          throw new Error(t("banks.import.fileHint"));
        const text = await file.text();
        if (!text.trim()) throw new Error("import.batch_limit");
        setStructured(text);
        setFormat(/\.csv$/i.test(file.name) ? "csv" : "json");
      } else if (!file.type.startsWith("image/")) {
        const text = await extractDocumentText(file);
        if (!text) throw new Error(t("banks.import.noText"));
        setSource(text);
        setImage(undefined);
      } else {
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        const parsed = screenshotSchema.safeParse({ type: file.type, data });
        if (!parsed.success) throw new Error(t("banks.import.aiFileHint"));
        setImage(parsed.data);
      }
    } catch (err) {
      setError(translateError((err as Error).message));
    } finally {
      setBusy(null);
    }
  }

  function preview(
    text: string,
    kind: keyof typeof templates,
    issues?: QuestionImportIssue[],
  ) {
    const existing = useAppStore
      .getState()
      .questions.filter((q) => q.bankId === bankId);
    onPreview(previewQuestions(text, kind, existing), issues);
  }

  async function submit() {
    if (busy) return;
    setError("");
    try {
      if (isStatic) return preview(structured, format);
      if (converted !== undefined) return preview(converted, "json");
      if (!model) return;
      if (!image && source.trim().length > 100_000)
        throw new Error(t("banks.import.tooLong"));
      setBusy("ai");
      const result = await convert(model, image ? "" : source, image);
      const text = JSON.stringify(result.questions, null, 2);
      preview(text, "json", result.errors);
      setConverted(text);
    } catch (err) {
      setError(translateError((err as Error).message));
    } finally {
      setBusy(null);
    }
  }

  function exportQuestions() {
    const url = URL.createObjectURL(
      format === "csv"
        ? new Blob([questionsCsv(bankQuestions)], {
            type: "text/csv;charset=utf-8",
          })
        : new Blob(
            [
              JSON.stringify(
                bankQuestions.map((q) => questionSchema.parse(q)),
                null,
                2,
              ),
            ],
            { type: "application/json" },
          ),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    const safeName = (bankName ?? "cramflow").replace(/[\\/:*?"<>|]/g, "_");
    anchor.download = `${safeName}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const upload = (
    <>
      <Button
        variant="outline"
        disabled={!!busy}
        onClick={() => fileInput.current?.click()}
      >
        <Upload data-icon="inline-start" />
        {busy === "file"
          ? t("banks.import.extracting")
          : t(isStatic ? "banks.import.uploadStatic" : "banks.import.uploadAi")}
      </Button>
      <input
        hidden
        ref={fileInput}
        type="file"
        disabled={!!busy}
        accept={isStatic ? ".json,.csv" : aiFileTypes}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void readFile(file);
        }}
      />
    </>
  );
  const editingJson = !isStatic && converted !== undefined;
  const validateOnly = isStatic || editingJson;
  const input = isStatic ? structured : converted;
  const canSubmit =
    input !== undefined ? input.trim() : model && (image || source.trim());
  const convertLabel =
    busy === "ai" ? t("banks.import.aiBusy") : t("banks.import.aiConvert");
  return (
    <div className="flex flex-col gap-5">
      {isStatic ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              items={formats}
              value={format}
              disabled={!!busy}
              onValueChange={(value) => {
                if (value) setFormat(value);
                setError("");
              }}
            >
              <SelectTrigger aria-label={t("banks.import.formatAria")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {formats.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {upload}
            <Button
              variant="outline"
              disabled={!bankQuestions.length}
              onClick={exportQuestions}
            >
              <Download data-icon="inline-start" />
              {t("banks.import.export")}
            </Button>
            <a
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "sm:ml-auto",
              })}
              href="/chaoxing.user.js"
              download="chaoxing.user.js"
            >
              <img
                src={chaoxingLogo}
                alt=""
                aria-hidden
                className="size-4 shrink-0"
              />
              {t("banks.import.script")}
            </a>
          </div>
          <Textarea
            aria-label={t("banks.import.contentAria")}
            aria-invalid={!!error}
            value={structured}
            disabled={!!busy}
            onChange={(e) => {
              setStructured(e.target.value);
              setError("");
            }}
            placeholder={templates[format]}
            className="min-h-80 max-h-[55vh] p-4 font-mono leading-6"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {editingJson ? (
            <>
              <Button
                className="self-start"
                variant="outline"
                onClick={() => {
                  setConverted(undefined);
                  setError("");
                }}
              >
                {t("banks.import.editSource")}
              </Button>
              <Textarea
                aria-label={t("banks.import.contentAria")}
                value={converted}
                onChange={(e) => {
                  setConverted(e.target.value);
                  setError("");
                }}
                className="min-h-80 max-h-[55vh] p-4 font-mono leading-6"
              />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  itemToStringLabel={labelFrom(
                    configs.map((c) => ({
                      value: c.id,
                      label: `${c.model} · ${c.storage} · ${c.id.slice(0, 6)}`,
                    })),
                  )}
                  value={model?.id ?? null}
                  onValueChange={(id) => {
                    if (id) setModelId(id);
                    setError("");
                  }}
                  disabled={!!busy || !configs.length}
                >
                  <SelectTrigger
                    aria-label={t("banks.import.modelAria")}
                    className="max-w-full"
                  >
                    <SelectValue placeholder={t("banks.import.noModels")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {configs.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.model} · {c.storage} · {c.id.slice(0, 6)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {upload}
                {image && (
                  <Button
                    variant="ghost"
                    disabled={!!busy}
                    onClick={() => {
                      setImage(undefined);
                      setError("");
                    }}
                  >
                    {t("banks.import.removeImage")}
                  </Button>
                )}
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                {t(image ? "banks.import.imageNotice" : "banks.import.aiHint")}
              </p>
              {image ? (
                <img
                  className="max-h-80 max-w-full object-contain"
                  alt={t("banks.import.imageAlt")}
                  src={`data:${image.type};base64,${image.data}`}
                />
              ) : (
                <Textarea
                  aria-label={t("banks.import.contentAria")}
                  value={source}
                  disabled={!!busy}
                  placeholder={t("banks.import.aiPlaceholder")}
                  onPaste={(event) => {
                    const screenshot = Array.from(
                      event.clipboardData.files,
                    ).find((file) => file.type.startsWith("image/"));
                    if (!screenshot || busy) return;
                    event.preventDefault();
                    void readFile(screenshot);
                  }}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setError("");
                  }}
                  className="min-h-80 max-h-[55vh] p-4 leading-6"
                />
              )}
            </>
          )}
        </div>
      )}
      <Tooltip open={!!error}>
        <TooltipTrigger render={<div className="h-px -my-2.5" />} />
        <TooltipContent side="bottom" role="alert">
          {error}
        </TooltipContent>
      </Tooltip>
      <Button
        className="w-full"
        onClick={submit}
        disabled={!!busy || !canSubmit}
      >
        {validateOnly ? t("banks.import.validate") : convertLabel}
        <ArrowRight data-icon="inline-end" />
      </Button>
    </div>
  );
}
