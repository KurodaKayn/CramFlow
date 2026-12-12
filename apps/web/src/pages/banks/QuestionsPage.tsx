import { useState, type FormEvent } from "react";
import {
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared";
import type { Question, QuestionType } from "@/model/mock-data";
import { useAppStore } from "@/model/store";

const emptyForm = {
  stem: "",
  type: "单选题" as QuestionType,
  options: "",
  answer: "",
  explanation: "",
  tags: "",
  difficulty: "中等" as Question["difficulty"],
};
const types: QuestionType[] = [
  "单选题",
  "多选题",
  "判断题",
  "填空题",
  "简答题",
];

function statusColor(status: Question["status"]) {
  if (status === "稳固") return "bg-primary";
  if (status === "高危") return "bg-[#ce7656]";
  return "bg-[#d18b38]";
}

function answerPlaceholder(type: QuestionType) {
  if (type === "多选题") return "例如：A，C";
  if (type === "填空题") return "多个空用逗号分隔";
  return "例如：A";
}

export function QuestionsPage() {
  const { bankId = "" } = useParams();
  const navigate = useNavigate();
  const allQuestions = useAppStore((state) => state.questions);
  const questions = allQuestions.filter(
    (question) => question.bankId === bankId,
  );
  const addQuestion = useAppStore((state) => state.addQuestion);
  const updateQuestion = useAppStore((state) => state.updateQuestion);
  const deleteQuestion = useAppStore((state) => state.deleteQuestion);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("全部题型");
  const [status, setStatus] = useState("全部状态");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState("");
  const filtered = questions.filter((question) => {
    const matchesQuery =
      question.stem.includes(query) ||
      question.tags.some((tag) => tag.includes(query));
    return (
      matchesQuery &&
      (type === "全部题型" || question.type === type) &&
      (status === "全部状态" || question.status === status)
    );
  });

  const openEditor = (question?: Question) => {
    setEditing(question ?? null);
    setForm(
      question
        ? {
            stem: question.stem,
            type: question.type,
            options: question.options.join("\n"),
            answer: question.answer.join("\n"),
            explanation: question.explanation,
            tags: question.tags.join("，"),
            difficulty: question.difficulty,
          }
        : emptyForm,
    );
    setEditorOpen(true);
  };

  const [saving, setSaving] = useState(false);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.stem.trim() || !form.answer.trim() || saving) return;
    setSaving(true);
    try {
      const isText = form.type === "填空题" || form.type === "简答题";
      const answer = (
        form.type === "简答题" ? [form.answer] : form.answer.split(/\n/)
      )
        .map((item) => (isText ? item.trim() : item.trim().toUpperCase()))
        .filter(Boolean);
      let options: string[] = [];
      if (!isText)
        options =
          form.type === "判断题"
            ? ["正确", "错误"]
            : form.options.split("\n").filter((item) => item.trim());
      const patch = {
        stem: form.stem,
        type: form.type,
        options,
        answer,
        explanation: form.explanation || "暂无解析，可稍后补充。",
        tags: form.tags
          .split(/[，,]/)
          .map((item) => item.trim())
          .filter(Boolean),
        difficulty: form.difficulty,
      };
      if (editing) await updateQuestion(editing.id, patch);
      else
        await addQuestion({
          id: `question-${Date.now()}`,
          bankId,
          ...patch,
          mastery: 0,
          status: "未练习",
          wrongCount: 0,
          correctStreak: 0,
        });
      setNotice(editing ? "题目修改已保存" : "新题目已加入题库");
      setEditorOpen(false);
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map((question) => question.id)));
  };

  const removeSelected = async () => {
    try {
      for (const id of selected) await deleteQuestion(id);
      setSelected(new Set());
      setNotice("选中的题目已删除");
    } catch (error) {
      setNotice((error as Error).message);
    }
  };

  const exportQuestions = () => {
    const data = selected.size
      ? questions.filter((question) => selected.has(question.id))
      : questions;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `cramflow-${bankId}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice(`已在本地导出 ${data.length} 道题`);
  };

  return (
    <div>
      <PageHeader
        title="题库管理"
        description={`共 ${questions.length} 道题目，支持五种题型，所有修改自动保存到账号。`}
        actions={
          <>
            <Button variant="outline" onClick={exportQuestions}>
              <Download />
              导出{selected.size ? ` (${selected.size})` : ""}
            </Button>
            <Button onClick={() => openEditor()}>
              <Plus />
              新增题目
            </Button>
          </>
        }
      />
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-3 text-xs text-primary">
          {notice}
          <button
            type="button"
            className="ml-auto"
            onClick={() => setNotice("")}
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
      <Card className="border-0 ring-border/80">
        <CardContent className="p-4 md:p-5">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索题干或标签…"
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={type}
                onChange={(event) => setType(event.target.value)}
                className="h-9 min-w-28 rounded-lg border bg-background px-3 text-xs"
              >
                <option>全部题型</option>
                {types.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="h-9 min-w-28 rounded-lg border bg-background px-3 text-xs"
              >
                <option>全部状态</option>
                <option>稳固</option>
                <option>临界</option>
                <option>高危</option>
                <option>未练习</option>
              </select>
              <Button
                variant="outline"
                onClick={() => navigate(`/banks/${bankId}/import`)}
              >
                <Upload />
                导入
              </Button>
            </div>
          </div>
          {selected.size > 0 && (
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-primary/[0.06] px-4 py-2.5 text-xs">
              <span>
                已选择 <strong>{selected.size}</strong> 道题
              </span>
              <Button variant="ghost" size="sm" onClick={exportQuestions}>
                <Download />
                导出
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={removeSelected}
              >
                <Trash2 />
                删除
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto"
                onClick={() => setSelected(new Set())}
              >
                取消选择
              </Button>
            </div>
          )}
          <div className="nice-scrollbar mt-4 overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[800px] border-collapse text-left">
              <thead>
                <tr className="border-b bg-muted/45 text-[11px] text-muted-foreground">
                  <th className="w-12 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="选择全部题目"
                      checked={
                        filtered.length > 0 && selected.size === filtered.length
                      }
                      onChange={toggleAll}
                      className="accent-[var(--primary)]"
                    />
                  </th>
                  <th className="px-3 py-3 font-medium">题目</th>
                  <th className="w-24 px-3 py-3 font-medium">题型</th>
                  <th className="w-32 px-3 py-3 font-medium">掌握状态</th>
                  <th className="w-24 px-3 py-3 font-medium">正确率</th>
                  <th className="w-24 px-3 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((question) => (
                  <tr
                    key={question.id}
                    className="border-b last:border-0 hover:bg-muted/25"
                  >
                    <td className="px-4 py-4">
                      <input
                        type="checkbox"
                        aria-label={`选择题目 ${question.id}`}
                        checked={selected.has(question.id)}
                        onChange={() =>
                          setSelected((previous) => {
                            const next = new Set(previous);
                            if (next.has(question.id)) next.delete(question.id);
                            else next.add(question.id);
                            return next;
                          })
                        }
                        className="accent-[var(--primary)]"
                      />
                    </td>
                    <td className="max-w-md px-3 py-4">
                      <button
                        type="button"
                        onClick={() => openEditor(question)}
                        className="line-clamp-2 text-left text-xs leading-5 font-medium hover:text-primary"
                      >
                        {question.stem}
                      </button>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {question.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="px-1.5 text-[9px]"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <Badge variant="outline">{question.type}</Badge>
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`size-2 rounded-full ${statusColor(question.status)}`}
                        />
                        {question.status}
                      </div>
                    </td>
                    <td className="px-3 py-4 text-xs">{question.mastery}%</td>
                    <td className="px-3 py-4">
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditor(question)}
                          aria-label="编辑题目"
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={async () => {
                            try {
                              await deleteQuestion(question.id);
                              setNotice("题目已删除");
                            } catch (error) {
                              setNotice((error as Error).message);
                            }
                          }}
                          aria-label="删除题目"
                          className="hover:text-destructive"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="py-16 text-center text-xs text-muted-foreground">
                没有匹配的题目，试试调整筛选条件。
              </div>
            )}
          </div>
          <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              显示 {filtered.length} / {questions.length} 道明细题
            </span>
            <span>数据已持久化保存</span>
          </div>
        </CardContent>
      </Card>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-2xl">
          <form onSubmit={save}>
            <DialogHeader>
              <DialogTitle>{editing ? "编辑题目" : "新增题目"}</DialogTitle>
              <DialogDescription>
                选择题答案填写选项字母，判断题填写正确或错误，填空按空依次填写。
              </DialogDescription>
            </DialogHeader>
            <div className="nice-scrollbar max-h-[60vh] space-y-4 overflow-y-auto py-4 pr-1">
              <div>
                <label className="mb-1.5 block text-xs font-medium">题干</label>
                <textarea
                  required
                  value={form.stem}
                  onChange={(event) =>
                    setForm({ ...form, stem: event.target.value })
                  }
                  className="min-h-24 w-full rounded-lg border bg-background p-3 text-sm leading-6 outline-none focus:border-primary"
                  placeholder="输入题目内容…"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    题型
                  </label>
                  <select
                    value={form.type}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        type: event.target.value as QuestionType,
                      })
                    }
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {types.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    难度
                  </label>
                  <select
                    value={form.difficulty}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        difficulty: event.target
                          .value as Question["difficulty"],
                      })
                    }
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    <option>简单</option>
                    <option>中等</option>
                    <option>困难</option>
                  </select>
                </div>
              </div>
              {form.type !== "填空题" && form.type !== "简答题" && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    选项（每行一个）
                  </label>
                  <textarea
                    value={form.options}
                    onChange={(event) =>
                      setForm({ ...form, options: event.target.value })
                    }
                    className="min-h-28 w-full rounded-lg border bg-background p-3 text-sm outline-none focus:border-primary"
                    placeholder={"选项 A\n选项 B\n选项 C\n选项 D"}
                  />
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  正确答案
                </label>
                <Input
                  required
                  value={form.answer}
                  onChange={(event) =>
                    setForm({ ...form, answer: event.target.value })
                  }
                  placeholder={answerPlaceholder(form.type)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">解析</label>
                <textarea
                  value={form.explanation}
                  onChange={(event) =>
                    setForm({ ...form, explanation: event.target.value })
                  }
                  className="min-h-20 w-full rounded-lg border bg-background p-3 text-sm outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  标签（逗号分隔）
                </label>
                <Input
                  value={form.tags}
                  onChange={(event) =>
                    setForm({ ...form, tags: event.target.value })
                  }
                  placeholder="传输层，TCP"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
              >
                取消
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "保存中…" : "保存题目"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
