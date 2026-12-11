import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  FileImage,
  FileText,
  Loader2,
  ScanText,
  Upload,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared";
import type { Question, QuestionType } from "@/model/mock-data";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

type ImportMethod = "file" | "text" | "ocr";
interface ImportRow {
  id: number;
  stem: string;
  type: QuestionType;
  answer: string;
  duplicate: boolean;
  included: boolean;
}

const sampleRows: ImportRow[] = [
  {
    id: 1,
    stem: "TCP 与 UDP 的主要区别是什么？",
    type: "简答题",
    answer: "参考解析",
    duplicate: false,
    included: true,
  },
  {
    id: 2,
    stem: "DNS 使用什么传输层协议？",
    type: "单选题",
    answer: "A",
    duplicate: false,
    included: true,
  },
  {
    id: 3,
    stem: "TCP 三次握手过程中，第二次握手报文的标志位是什么？",
    type: "单选题",
    answer: "B",
    duplicate: true,
    included: false,
  },
];

export function ImportPage() {
  const { bankId = "" } = useParams();
  const navigate = useNavigate();
  const importQuestions = useAppStore((state) => state.importQuestions);
  const [step, setStep] = useState(1);
  const [method, setMethod] = useState<ImportMethod>("file");
  const [text, setText] = useState(
    "1. TCP 与 UDP 的主要区别是什么？\n答案：从连接性、可靠性、开销和应用场景回答。\n\n2. DNS 使用什么传输层协议？\nA. UDP  B. TCP  C. HTTP  D. FTP\n答案：A",
  );
  const [fileName, setFileName] = useState("");
  const [parsing, setParsing] = useState(false);
  const [rows, setRows] = useState(sampleRows);
  const [imported, setImported] = useState(0);

  const parse = () => {
    setParsing(true);
    window.setTimeout(() => {
      setRows(sampleRows.map((row) => ({ ...row })));
      setParsing(false);
      setStep(2);
    }, 700);
  };

  const confirm = () => {
    const selected = rows.filter((row) => row.included);
    const questions: Question[] = selected.map((row, index) => ({
      id: `import-${Date.now()}-${index}`,
      bankId,
      stem: row.stem,
      type: row.type,
      options: row.type === "单选题" ? ["UDP", "TCP", "HTTP", "FTP"] : [],
      answer: row.answer.split(/[，,]/).map((item) => item.trim()),
      explanation: "这是从导入预览生成的 Mock 解析，可在题库管理中继续编辑。",
      tags: ["批量导入"],
      mastery: 0,
      status: "未练习",
      wrongCount: 0,
      correctStreak: 0,
      difficulty: "中等",
    }));
    importQuestions(questions);
    setImported(questions.length);
    setStep(3);
  };

  const methods = [
    {
      id: "file" as const,
      title: "上传文档",
      description: "PDF、Word、Excel、TXT 与 Markdown",
      icon: FileText,
    },
    {
      id: "text" as const,
      title: "AI 文本转换",
      description: "粘贴杂乱文字，智能识别题目结构",
      icon: Bot,
    },
    {
      id: "ocr" as const,
      title: "截图 OCR",
      description: "从试卷或课件截图中提取题目",
      icon: ScanText,
    },
  ];
  const selectedCount = rows.filter((row) => row.included).length;
  let fileHint = "支持 PNG / JPG，单张不超过 10 MB";
  if (method === "file") fileHint = "支持 PDF / DOCX / XLSX / CSV / TXT / MD";
  if (fileName) fileHint = "文件已就绪，点击右下角开始 Mock 解析";

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="导入题目"
        description="所有解析都在本地模拟。你可以完整体验导入、预览编辑、查重和确认入库流程。"
      />
      <div className="mb-6 flex items-center justify-center gap-0">
        {["选择导入方式", "预览与查重", "完成入库"].map((label, index) => {
          const number = index + 1;
          return (
            <div key={label} className="flex items-center">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full border text-xs font-semibold",
                    step >= number &&
                      "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  {step > number ? <Check className="size-3.5" /> : number}
                </span>
                <span
                  className={cn(
                    "hidden text-xs sm:block",
                    step === number
                      ? "font-medium text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </div>
              {number < 3 && (
                <div
                  className={cn(
                    "mx-3 h-px w-10 bg-border md:mx-6 md:w-20",
                    step > number && "bg-primary",
                  )}
                />
              )}
            </div>
          );
        })}
      </div>

      {step === 1 && (
        <div className="page-enter">
          <div className="grid gap-4 md:grid-cols-3">
            {methods.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => {
                  setMethod(item.id);
                  setFileName("");
                }}
                className={cn(
                  "rounded-2xl border bg-card p-5 text-left transition hover:border-primary/35",
                  method === item.id &&
                    "border-primary bg-primary/[0.04] ring-1 ring-primary/15",
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground",
                      method === item.id && "bg-primary/10 text-primary",
                    )}
                  >
                    <item.icon className="size-5" />
                  </span>
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full border",
                      method === item.id &&
                        "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {method === item.id && <Check className="size-3" />}
                  </span>
                </div>
                <h2 className="mt-4 text-sm font-semibold">{item.title}</h2>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  {item.description}
                </p>
              </button>
            ))}
          </div>
          <Card className="mt-5 border-0 ring-border/80">
            <CardContent className="p-5 md:p-6">
              {method === "text" ? (
                <div>
                  <div className="mb-3 flex items-center gap-2">
                    <FileText className="size-4 text-primary" />
                    <h2 className="text-sm font-semibold">粘贴原始学习资料</h2>
                    <Badge variant="secondary">Mock AI</Badge>
                  </div>
                  <textarea
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    className="nice-scrollbar min-h-64 w-full resize-y rounded-xl border bg-muted/25 p-4 font-mono text-xs leading-6 outline-none focus:border-primary"
                    placeholder="粘贴题库文字，支持题号、选项与答案混排…"
                  />
                  <div className="mt-2 text-[11px] text-muted-foreground">
                    已输入 {text.length} 个字符 ·
                    实际项目中将调用模型解析为结构化题目
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const file = event.dataTransfer.files[0];
                    if (file) setFileName(file.name);
                  }}
                  className="rounded-2xl border border-dashed bg-muted/20 px-6 py-14 text-center transition hover:border-primary/40 hover:bg-primary/[0.025]"
                >
                  <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    {method === "file" ? (
                      <Upload className="size-6" />
                    ) : (
                      <FileImage className="size-6" />
                    )}
                  </span>
                  <h2 className="mt-4 text-sm font-semibold">
                    {fileName ||
                      (method === "file"
                        ? "拖拽文档到这里，或点击选择"
                        : "拖拽题目截图到这里")}
                  </h2>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {fileHint}
                  </p>
                  <label className="mt-5 inline-flex">
                    <input
                      type="file"
                      className="sr-only"
                      accept={
                        method === "file"
                          ? ".pdf,.docx,.xlsx,.csv,.txt,.md"
                          : "image/*"
                      }
                      onChange={(event) =>
                        setFileName(event.target.files?.[0]?.name ?? "")
                      }
                    />
                    <span className="inline-flex h-9 cursor-pointer items-center rounded-lg border bg-card px-4 text-xs font-medium shadow-sm hover:bg-muted">
                      {fileName ? "重新选择文件" : "选择文件"}
                    </span>
                  </label>
                </div>
              )}
              <div className="mt-5 flex items-center justify-between border-t pt-4">
                <div className="text-[11px] text-muted-foreground">
                  解析后可以逐题编辑，不会直接写入题库
                </div>
                <Button
                  onClick={parse}
                  disabled={
                    parsing || (method === "text" ? !text.trim() : !fileName)
                  }
                >
                  {parsing ? <Loader2 className="animate-spin" /> : <Bot />}
                  {parsing ? "正在识别…" : "开始解析"}
                  <ArrowRight />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {step === 2 && (
        <div className="page-enter">
          <Card className="border-0 ring-border/80">
            <CardContent className="p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">解析结果预览</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    识别到 {rows.length} 道题，其中{" "}
                    {rows.filter((row) => row.duplicate).length} 道疑似重复
                  </p>
                </div>
                <div className="flex gap-2">
                  <Badge variant="secondary">将导入 {selectedCount} 道</Badge>
                  <Badge variant="outline">
                    跳过 {rows.length - selectedCount} 道
                  </Badge>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className={cn(
                      "rounded-xl border p-4",
                      !row.included && "bg-muted/35 opacity-60",
                      row.duplicate && row.included && "border-[#d18b38]/40",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        aria-label={`选择导入第 ${row.id} 题`}
                        checked={row.included}
                        onChange={() =>
                          setRows(
                            rows.map((item) =>
                              item.id === row.id
                                ? { ...item, included: !item.included }
                                : item,
                            ),
                          )
                        }
                        className="mt-2 accent-[var(--primary)]"
                      />
                      <span className="mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-[10px]">
                        {row.id}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={row.type}
                            onChange={(event) =>
                              setRows(
                                rows.map((item) =>
                                  item.id === row.id
                                    ? {
                                        ...item,
                                        type: event.target
                                          .value as QuestionType,
                                      }
                                    : item,
                                ),
                              )
                            }
                            className="h-7 rounded-md border bg-background px-2 text-[10px]"
                          >
                            {[
                              "单选题",
                              "多选题",
                              "判断题",
                              "填空题",
                              "简答题",
                            ].map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </select>
                          {row.duplicate && (
                            <Badge
                              variant="outline"
                              className="border-[#d18b38]/30 text-[#a56b28]"
                            >
                              相似度 95% · 疑似重复
                            </Badge>
                          )}
                        </div>
                        <input
                          value={row.stem}
                          onChange={(event) =>
                            setRows(
                              rows.map((item) =>
                                item.id === row.id
                                  ? { ...item, stem: event.target.value }
                                  : item,
                              ),
                            )
                          }
                          className="mt-3 w-full rounded-lg border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                        />
                        <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span>答案</span>
                          <input
                            value={row.answer}
                            onChange={(event) =>
                              setRows(
                                rows.map((item) =>
                                  item.id === row.id
                                    ? { ...item, answer: event.target.value }
                                    : item,
                                ),
                              )
                            }
                            className="h-7 w-32 rounded-md border bg-background px-2 outline-none focus:border-primary"
                          />
                          {row.duplicate && (
                            <span className="ml-auto text-[#a56b28]">
                              默认跳过，勾选可覆盖选择
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between border-t pt-4">
                <Button variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft />
                  返回上一步
                </Button>
                <Button onClick={confirm} disabled={selectedCount === 0}>
                  <Check />
                  确认导入 {selectedCount} 道题
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {step === 3 && (
        <Card className="page-enter border-0 ring-border/80">
          <CardContent className="py-14 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 className="size-8" />
            </span>
            <h2 className="mt-5 text-xl font-semibold">题目已加入项目</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              成功导入 {imported} 道题，跳过 {rows.length - imported}{" "}
              道。现在可以编辑或开始抽题练习。
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setStep(1);
                  setFileName("");
                }}
              >
                继续导入
              </Button>
              <Button onClick={() => navigate(`/banks/${bankId}/questions`)}>
                查看题库
                <ArrowRight />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
