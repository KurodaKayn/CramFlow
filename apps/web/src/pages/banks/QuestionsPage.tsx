import { useMemo, useState, type FormEvent } from "react";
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
import { types, statuses } from "@/features/banks";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { labelFrom } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { questionSchema, questionsCsv } from "@cramflow/shared";
import { questionFormSchema, zodErrorKey } from "@/lib/validation";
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

function statusColor(status: Question["status"]) {
  if (status === "stable") return "bg-primary";
  if (status === "high_risk") return "bg-[#ce7656]";
  return "bg-[#d18b38]";
}

export function QuestionsPage() {
  const { t } = useTranslation();
  const { bankId } = useParams({ from: "/auth/layout/banks/$bankId" });
  const navigate = useNavigate();
  const allQuestions = useAppStore((state) => state.questions);
  const questions = useMemo(
    () => allQuestions.filter((question) => question.bankId === bankId),
    [allQuestions, bankId],
  );
  const bankName =
    useAppStore(
      (state) =>
        state.banks.find((bank) => bank.id === bankId)?.name ?? "cramflow",
    ) ?? "cramflow";
  const addQuestion = useAppStore((state) => state.addQuestion);
  const updateQuestion = useAppStore((state) => state.updateQuestion);
  const deleteQuestion = useAppStore((state) => state.deleteQuestion);
  const filters = useSearch({ from: "/auth/layout/banks/$bankId/questions" });
  const { q: query = "", type = "all", status = "all" } = filters;
  const update = (patch: typeof filters) =>
    void navigate({
      to: "/banks/$bankId/questions",
      params: { bankId },
      search: { ...filters, ...patch },
      replace: true,
      resetScroll: false,
    });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState("");
  const filtered = useMemo(
    () =>
      questions.filter((question) => {
        const matchesQuery =
          question.stem.includes(query) ||
          question.tags.some((tag) => tag.includes(query));
        return (
          matchesQuery &&
          (type === "all" || question.type === type) &&
          (status === "all" || question.status === status)
        );
      }),
    [questions, query, type, status],
  );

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
    if (saving) return;
    const formParsed = questionFormSchema.safeParse(form);
    if (!formParsed.success) {
      setNotice(t(zodErrorKey(formParsed.error)));
      return;
    }
    const parsed = questionSchema.safeParse(formParsed.data);
    if (!parsed.success) {
      setNotice(t(zodErrorKey(parsed.error)));
      return;
    }
    setSaving(true);
    try {
      const patch = {
        ...parsed.data,
        explanation:
          parsed.data.explanation || t("banks.questions.defaultExplanation"),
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

  const exportQuestions = (format: "json" | "csv") => {
    const data = selected.size
      ? questions.filter((question) => selected.has(question.id))
      : questions;
    const url = URL.createObjectURL(
      format === "csv"
        ? new Blob([questionsCsv(data)], { type: "text/csv;charset=utf-8" })
        : new Blob(
            [
              JSON.stringify(
                data.map((q) => questionSchema.parse(q)),
                null,
                2,
              ),
            ],
            {
              type: "application/json",
            },
          ),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    const safeName = bankName.replace(/[\\/:*?"<>|]/g, "_");
    anchor.download = `${safeName}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice(t("banks.questions.exported", { n: data.length }));
  };

  return (
    <div>
      <PageHeader title={t("banks.questions.title")} />
      {notice && (
        <div className="mb-4 flex items-center gap-2 border-b pb-3 text-xs text-primary">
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
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) =>
                update({ q: event.target.value || undefined })
              }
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
                update({ type: types.find((item) => item === v) });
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
                update({ status: statuses.find((item) => item === v) });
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
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="outline" disabled={!questions.length} />}
            >
              <Download />
              {selected.size
                ? t("banks.questions.exportWithCount", { n: selected.size })
                : t("banks.questions.export")}
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => exportQuestions("json")}>
                JSON
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportQuestions("csv")}>
                CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            onClick={() =>
              navigate({
                to: "/banks/$bankId/import",
                params: { bankId: bankId },
              })
            }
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
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-2 text-xs">
          <span>
            {t("banks.questions.selectedCount", { n: selected.size })}
          </span>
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
      <div className="nice-scrollbar mt-4 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left tabular-nums">
          <thead>
            <tr className="border-b text-[11px] text-muted-foreground">
              <th className="w-7 py-3">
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
              <tr key={question.id} className="border-b">
                <td className="py-2.5">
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
                <td className="max-w-md px-3 py-2.5">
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
                <td className="px-3 py-2.5">
                  <Badge variant="outline">
                    {t(`question.type.${question.type}`)}
                  </Badge>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`size-2 rounded-full ${statusColor(question.status)}`}
                    />
                    {t(`question.status.${question.status}`)}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-xs">{question.mastery}%</td>
                <td className="px-3 py-2.5">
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
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>
          {t("banks.questions.showing", {
            shown: filtered.length,
            total: questions.length,
          })}
        </span>
        <span>{t("banks.questions.persisted")}</span>
      </div>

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
