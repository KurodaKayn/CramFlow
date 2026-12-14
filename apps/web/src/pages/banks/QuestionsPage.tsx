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
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { labelFrom } from "@/lib/utils";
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
import type { Question, QuestionType } from "@/model/mock-data";
import { useAppStore } from "@/model/store";

const emptyForm = {
  stem: "",
  type: "single" as QuestionType,
  options: "",
  answer: "",
  explanation: "",
  tags: "",
  difficulty: "medium" as Question["difficulty"],
};
const types: QuestionType[] = [
  "single",
  "multiple",
  "truefalse",
  "blank",
  "essay",
];
const statuses: Question["status"][] = [
  "stable",
  "borderline",
  "high_risk",
  "unseen",
];

function statusColor(status: Question["status"]) {
  if (status === "stable") return "bg-primary";
  if (status === "high_risk") return "bg-[#ce7656]";
  return "bg-[#d18b38]";
}

export function QuestionsPage() {
  const { t } = useTranslation();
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
  const [type, setType] = useState<QuestionType | "all">("all");
  const [status, setStatus] = useState<Question["status"] | "all">("all");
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
      (type === "all" || question.type === type) &&
      (status === "all" || question.status === status)
    );
  });

  const answerPlaceholder = (questionType: QuestionType) => {
    if (questionType === "multiple")
      return t("banks.questions.answerPlaceholderMultiple");
    if (questionType === "truefalse")
      return t("banks.questions.answerPlaceholderTrueFalse");
    if (questionType === "blank")
      return t("banks.questions.answerPlaceholderBlank");
    return t("banks.questions.answerPlaceholder");
  };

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
            tags: question.tags.join(t("banks.questions.tagSeparator")),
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
      const isText = form.type === "blank" || form.type === "essay";
      const answer = (
        form.type === "essay" ? [form.answer] : form.answer.split(/\n/)
      )
        .map((item) => (isText ? item.trim() : item.trim().toUpperCase()))
        .filter(Boolean);
      let options: string[] = [];
      if (!isText)
        options =
          form.type === "truefalse"
            ? ["T", "F"]
            : form.options.split("\n").filter((item) => item.trim());
      const patch = {
        stem: form.stem,
        type: form.type,
        options,
        answer,
        explanation:
          form.explanation || t("banks.questions.defaultExplanation"),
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
          status: "unseen",
          wrongCount: 0,
          correctStreak: 0,
        });
      setNotice(
        editing
          ? t("banks.questions.savedEdit")
          : t("banks.questions.savedNew"),
      );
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
      setNotice(t("banks.questions.deletedSelected"));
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
    setNotice(t("banks.questions.exported", { n: data.length }));
  };

  return (
    <div>
      <PageHeader title={t("banks.questions.title")} />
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
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("banks.questions.searchPlaceholder")}
                  className="pl-9"
                />
              </div>
              <div className="flex gap-2">
                <Select
                  itemToStringLabel={labelFrom([
                    { value: "all", label: t("banks.questions.allTypes") },
                    ...types.map((item) => ({
                      value: item,
                      label: t(`question.type.${item}`),
                    })),
                  ])}
                  value={type}
                  onValueChange={(v) => {
                    if (!v) return;
                    setType(v as QuestionType | "all");
                  }}
                >
                  <SelectTrigger className="h-9 min-w-28 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {t("banks.questions.allTypes")}
                    </SelectItem>
                    {types.map((item) => (
                      <SelectItem key={item} value={item}>
                        {t(`question.type.${item}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  itemToStringLabel={labelFrom([
                    { value: "all", label: t("banks.questions.allStatuses") },
                    ...statuses.map((item) => ({
                      value: item,
                      label: t(`question.status.${item}`),
                    })),
                  ])}
                  value={status}
                  onValueChange={(v) => {
                    if (!v) return;
                    setStatus(v as Question["status"] | "all");
                  }}
                >
                  <SelectTrigger className="h-9 min-w-28 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {t("banks.questions.allStatuses")}
                    </SelectItem>
                    {statuses.map((item) => (
                      <SelectItem key={item} value={item}>
                        {t(`question.status.${item}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={exportQuestions}>
                <Download />
                {selected.size
                  ? t("banks.questions.exportWithCount", { n: selected.size })
                  : t("banks.questions.export")}
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate(`/banks/${bankId}/import`)}
              >
                <Upload />
                {t("banks.questions.importAction")}
              </Button>
              <Button onClick={() => openEditor()}>
                <Plus />
                {t("banks.questions.newQuestion")}
              </Button>
            </div>
          </div>
          {selected.size > 0 && (
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-primary/[0.06] px-4 py-2.5 text-xs">
              <span>
                {t("banks.questions.selectedCount", { n: selected.size })}
              </span>
              <Button variant="ghost" size="sm" onClick={exportQuestions}>
                <Download />
                {t("banks.questions.export")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={removeSelected}
              >
                <Trash2 />
                {t("common.delete")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto"
                onClick={() => setSelected(new Set())}
              >
                {t("banks.questions.clearSelection")}
              </Button>
            </div>
          )}
          <div className="nice-scrollbar mt-4 overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[800px] border-collapse text-left">
              <thead>
                <tr className="border-b bg-muted/45 text-[11px] text-muted-foreground">
                  <th className="w-12 px-4 py-3">
                    <Checkbox
                      aria-label={t("banks.questions.selectAll")}
                      checked={
                        filtered.length > 0 && selected.size === filtered.length
                      }
                      onCheckedChange={toggleAll}
                    />
                  </th>
                  <th className="px-3 py-3 font-medium">
                    {t("banks.questions.columnQuestion")}
                  </th>
                  <th className="w-24 px-3 py-3 font-medium">
                    {t("banks.questions.columnType")}
                  </th>
                  <th className="w-32 px-3 py-3 font-medium">
                    {t("banks.questions.columnStatus")}
                  </th>
                  <th className="w-24 px-3 py-3 font-medium">
                    {t("banks.questions.columnAccuracy")}
                  </th>
                  <th className="w-24 px-3 py-3 font-medium">
                    {t("banks.questions.columnActions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((question) => (
                  <tr
                    key={question.id}
                    className="border-b last:border-0 hover:bg-muted/25"
                  >
                    <td className="px-4 py-4">
                      <Checkbox
                        aria-label={t("banks.questions.selectQuestion", {
                          id: question.id,
                        })}
                        checked={selected.has(question.id)}
                        onCheckedChange={() =>
                          setSelected((previous) => {
                            const next = new Set(previous);
                            if (next.has(question.id)) next.delete(question.id);
                            else next.add(question.id);
                            return next;
                          })
                        }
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
                      <Badge variant="outline">
                        {t(`question.type.${question.type}`)}
                      </Badge>
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`size-2 rounded-full ${statusColor(question.status)}`}
                        />
                        {t(`question.status.${question.status}`)}
                      </div>
                    </td>
                    <td className="px-3 py-4 text-xs">{question.mastery}%</td>
                    <td className="px-3 py-4">
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditor(question)}
                          aria-label={t("banks.questions.editQuestion")}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={async () => {
                            try {
                              await deleteQuestion(question.id);
                              setNotice(t("banks.questions.deleted"));
                            } catch (error) {
                              setNotice((error as Error).message);
                            }
                          }}
                          aria-label={t("banks.questions.deleteQuestion")}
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
                {t("banks.questions.empty")}
              </div>
            )}
          </div>
          <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              {t("banks.questions.showing", {
                shown: filtered.length,
                total: questions.length,
              })}
            </span>
            <span>{t("banks.questions.persisted")}</span>
          </div>
        </CardContent>
      </Card>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-2xl">
          <form onSubmit={save}>
            <DialogHeader>
              <DialogTitle>
                {editing
                  ? t("banks.questions.editTitle")
                  : t("banks.questions.newTitle")}
              </DialogTitle>
              <DialogDescription>
                {t("banks.questions.dialogDescription")}
              </DialogDescription>
            </DialogHeader>
            <div className="nice-scrollbar max-h-[60vh] space-y-4 overflow-y-auto py-4 pr-1">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.questions.stemLabel")}
                </label>
                <Textarea
                  required
                  value={form.stem}
                  onChange={(event) =>
                    setForm({ ...form, stem: event.target.value })
                  }
                  className="min-h-24 bg-background leading-6"
                  placeholder={t("banks.questions.stemPlaceholder")}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    {t("banks.questions.typeLabel")}
                  </label>
                  <Select
                    itemToStringLabel={labelFrom(
                      types.map((item) => ({
                        value: item,
                        label: t(`question.type.${item}`),
                      })),
                    )}
                    value={form.type}
                    onValueChange={(v) => {
                      if (!v) return;
                      setForm({
                        ...form,
                        type: v as QuestionType,
                      });
                    }}
                  >
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {types.map((item) => (
                        <SelectItem key={item} value={item}>
                          {t(`question.type.${item}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    {t("banks.questions.difficultyLabel")}
                  </label>
                  <Select
                    itemToStringLabel={labelFrom([
                      { value: "easy", label: t("question.difficulty.easy") },
                      {
                        value: "medium",
                        label: t("question.difficulty.medium"),
                      },
                      { value: "hard", label: t("question.difficulty.hard") },
                    ])}
                    value={form.difficulty}
                    onValueChange={(v) => {
                      if (!v) return;
                      setForm({
                        ...form,
                        difficulty: v as Question["difficulty"],
                      });
                    }}
                  >
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="easy">
                        {t("question.difficulty.easy")}
                      </SelectItem>
                      <SelectItem value="medium">
                        {t("question.difficulty.medium")}
                      </SelectItem>
                      <SelectItem value="hard">
                        {t("question.difficulty.hard")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {form.type !== "blank" && form.type !== "essay" && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    {t("banks.questions.optionsLabel")}
                  </label>
                  <Textarea
                    value={form.options}
                    onChange={(event) =>
                      setForm({ ...form, options: event.target.value })
                    }
                    className="min-h-28 bg-background"
                    placeholder={t("banks.questions.optionsPlaceholder")}
                  />
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.questions.answerLabel")}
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
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.questions.explanationLabel")}
                </label>
                <Textarea
                  value={form.explanation}
                  onChange={(event) =>
                    setForm({ ...form, explanation: event.target.value })
                  }
                  className="min-h-20 bg-background"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  {t("banks.questions.tagsLabel")}
                </label>
                <Input
                  value={form.tags}
                  onChange={(event) =>
                    setForm({ ...form, tags: event.target.value })
                  }
                  placeholder={t("banks.questions.tagsPlaceholder")}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? t("banks.questions.saving")
                  : t("banks.questions.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
