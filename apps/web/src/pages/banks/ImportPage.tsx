import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Upload } from "lucide-react";
import { extract } from "@/lib/extract";
import { useNavigate, useParams } from "react-router-dom";
import { previewQuestions, type ImportPreview } from "@cramflow/shared";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared";
import { models, convert, type Model } from "@/lib/models";
import { useAppStore } from "@/model/store";
import { api } from "@/lib/api";

const example = JSON.stringify(
  [
    {
      type: "单选题",
      stem: "HTTP 默认端口是什么？",
      options: ["80", "443", "22"],
      answer: ["A"],
      explanation: "HTTP 默认端口为 80，HTTPS 为 443。",
      tags: ["网络"],
      difficulty: "简单",
    },
  ],
  null,
  2,
);
export function ImportPage() {
  const { bankId = "" } = useParams();
  const navigate = useNavigate();
  const existing = useAppStore((state) => state.questions);
  const [text, setText] = useState(example);
  const [format, setFormat] = useState<"json" | "csv">("json");
  const [rows, setRows] = useState<ImportPreview[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");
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
        setError((error as Error).message);
      }
    };
    void load();
  }, []);
  const convertWithAi = async () => {
    if (!aiConfigId || !text.trim() || aiBusy) return;
    setAiBusy(true);
    const requestVersion = ++previewVersion.current;
    setError("");
    try {
      const converted = await convert(
        configs.find((c) => c.id === aiConfigId)!,
        text,
      );
      const convertedText = JSON.stringify(converted.questions, null, 2);
      const preview = previewQuestions(
        convertedText,
        "json",
        existing.filter((q) => q.bankId === bankId),
      );
      if (requestVersion !== previewVersion.current) return;
      setText(convertedText);
      setFormat("json");
      setRows(preview);
      setSelected(
        new Set(
          preview.filter((r) => r.question && !r.duplicate).map((r) => r.row),
        ),
      );
    } catch (error) {
      setError((error as Error).message);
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
      setSelected(
        new Set(
          preview.filter((r) => r.question && !r.duplicate).map((r) => r.row),
        ),
      );
      setError("");
      setResult(null);
    } catch (error) {
      setError((error as Error).message);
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
      await useAppStore.getState().loadProjects();
      setResult(result);
      setRows([]);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="导入题目"
        description="JSON / CSV → 逐行校验与精确去重 → 确认入库。不会自动导入无效或重复题目。"
      />
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {result && (
        <div className="space-y-5 border-t py-8">
          <h2 className="text-lg font-medium">导入完成</h2>
          <p className="text-sm">
            新增 {result.imported} 道，服务端跳过重复 {result.skipped} 道。
          </p>
          <Button onClick={() => navigate(`/banks/${bankId}/questions`)}>
            查看题库
            <ArrowRight />
          </Button>
          <Button variant="outline" onClick={() => setResult(null)}>
            继续导入
          </Button>
        </div>
      )}
      {!result && !rows.length && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <select
              aria-label="转换模型"
              className="border p-2 text-xs max-w-full"
              value={aiConfigId}
              disabled={aiBusy}
              onChange={(e) => setAiConfigId(e.target.value)}
            >
              {!configs.length && <option>请先在设置中添加模型</option>}
              {configs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.model} · {c.storage} · {c.id.slice(0, 6)}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              disabled={!aiConfigId || aiBusy || extracting}
              onClick={() => void convertWithAi()}
            >
              {aiBusy ? "AI 转换中…" : "AI 转换并预览"}
            </Button>
            <select
              aria-label="导入格式"
              value={format}
              onChange={(e) => {
                previewVersion.current++;
                setFormat(e.target.value as "json" | "csv");
              }}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            >
              <option value="json">JSON</option>
              <option value="csv">CSV</option>
            </select>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
              <Upload className="size-4" />
              {extracting ? "提取中…" : "JSON、CSV、PDF、DOCX、XLSX 首表或截图"}
              <input
                type="file"
                className="sr-only"
                disabled={extracting || aiBusy}
                accept=".json,.csv,.pdf,.docx,.xlsx,image/*"
                onChange={async (e) => {
                  previewVersion.current++;
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 5_000_000) {
                    setError("文件不能超过 5 MB");
                    return;
                  }
                  try {
                    setExtracting(true);
                    e.target.value = "";
                    const version = previewVersion.current;
                    const extracted = await extract(file);
                    if (version !== previewVersion.current) return;
                    if (!extracted.trim())
                      throw new Error("没有可提取的文字，请使用截图识别");
                    setText(extracted);
                    setFormat(
                      /\.(csv|xlsx)$/i.test(file.name) ? "csv" : "json",
                    );
                    setError("");
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setExtracting(false);
                  }
                }}
              />
            </label>
          </div>
          <p className="text-xs leading-6 text-muted-foreground">
            字段：type、stem、options、answer、explanation、tags、difficulty。CSV
            中数组字段使用 JSON 数组或竖线 |
            分隔；判断题答案为“正确”或“错误”，选择题答案为 A、B
            等字母，填空答案按空排列，简答为一个完整参考答案。
          </p>
          <textarea
            aria-label="导入内容"
            value={text}
            onChange={(e) => {
              previewVersion.current++;
              setText(e.target.value);
            }}
            className="min-h-80 w-full rounded-lg border bg-background p-4 font-mono text-xs leading-6"
          />
          <div className="flex justify-end">
            <Button onClick={parse}>
              校验并预览
              <ArrowRight />
            </Button>
          </div>
        </div>
      )}
      {!result && rows.length > 0 && (
        <div className="space-y-4">
          <p className="text-sm">
            共 {rows.length} 道，已选择 {selected.size}{" "}
            道。无效项需返回修正后重新校验。
          </p>
          <div className="divide-y border-y">
            {rows.map((row) => (
              <label key={row.row} className="flex gap-3 py-4">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={selected.has(row.row)}
                  disabled={!row.question || row.duplicate}
                  onChange={() =>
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
                    第 {row.row} 题 · {row.question?.type ?? "校验失败"}
                    {row.duplicate ? " · 完全重复，已跳过" : ""}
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
                      答案：{row.question.answer.join("；")}
                      <br />
                      解析：{row.question.explanation || "暂无"}
                    </p>
                  )}
                  {row.errors.map((message, i) => (
                    <p key={i} className="mt-1 text-xs text-destructive">
                      {message}
                    </p>
                  ))}
                </div>
              </label>
            ))}
          </div>
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setRows([])}>
              <ArrowLeft />
              返回修正
            </Button>
            <Button disabled={busy || !selected.size} onClick={confirm}>
              <Check />
              {busy ? "保存中…" : `确认导入 ${selected.size} 道`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
