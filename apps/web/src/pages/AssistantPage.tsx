import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { Bot, Send, Trash2, Save } from "lucide-react";
import { labelFrom } from "@/lib/utils";
import {
  questionSchema,
  conversionPrompt,
  type Messages,
} from "@cramflow/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { models, chat, type Model } from "@/lib/models";
import { useAppStore } from "@/model/store";
import type { Question } from "@/model/mock-data";
export function AssistantPage() {
  const { t } = useTranslation();
  const { questions, owner, loadQuestions } = useAppStore();
  const [params, setParams] = useSearchParams();
  const q = questions.find((q) => q.id === params.get("question"));
  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);
  return (
    <section className="mx-auto max-w-3xl text-sm">
      <Combobox
        items={questions}
        itemToStringLabel={(item: Question) => item.stem}
        value={q ?? null}
        onValueChange={(item: Question | null) =>
          setParams({ question: item?.id ?? "" })
        }
      >
        <ComboboxInput
          aria-label={t("assistant.questionSelectAria")}
          placeholder={t("assistant.freeChat")}
          showClear
          className="w-full"
        />
        <ComboboxContent>
          <ComboboxEmpty>{t("nav.noResults")}</ComboboxEmpty>
          <ComboboxList>
            {(item: Question) => (
              <ComboboxItem key={item.id} value={item}>
                {item.stem.slice(0, 90)}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <Thread key={`${owner}:${q?.id}`} owner={owner} q={q} />
    </section>
  );
}
function Thread({ owner, q }: { owner: string; q?: Question }) {
  const { t } = useTranslation();
  const key = `chat:${owner}:${q?.id ?? "general"}`;
  const presets = `prompts:${owner}`;
  const [prompts, setPrompts] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem(presets) ?? "[]"),
  );
  const [history, setHistory] = useState<Messages>(() =>
    JSON.parse(localStorage.getItem(key) ?? "[]"),
  );
  const [configs, list] = useState<Model[]>([]);
  const [id, choose] = useState("");
  const [text, input] = useState("");
  const [busy, wait] = useState(false);
  const [notice, show] = useState("");
  const [draft, edit] = useState("");
  const [variant, setVariant] = useState(false);
  const { updateQuestion, addQuestion } = useAppStore();
  useEffect(() => {
    async function load() {
      try {
        const all = await models(owner);
        list(all);
        choose(all[0]?.id ?? "");
      } catch (e) {
        show((e as Error).message);
      }
    }
    void load();
  }, [owner]);
  function store(next: Messages) {
    localStorage.setItem(key, JSON.stringify(next));
    setHistory(next);
  }
  async function send(prompt: string, generate = false) {
    const model = configs.find((m) => m.id === id);
    if (!model || busy || !prompt.trim()) return;
    wait(true);
    show("");
    try {
      const context = q
        ? t("assistant.prompt.questionContext", {
            question: JSON.stringify(questionSchema.parse(q)),
          })
        : "";
      const next: Messages = [
        ...history.slice(-20),
        { role: "user", content: prompt },
      ];
      const messages = next.map((m, i) =>
        i === next.length - 1
          ? {
              ...m,
              content:
                context + prompt + (generate ? "\n" + conversionPrompt : ""),
            }
          : m,
      );
      const content = await chat(model, messages);
      store([
        ...history,
        { role: "user", content: prompt },
        { role: "assistant", content },
      ]);
      input("");
      if (generate || !draft) {
        setVariant(generate);
        edit(generate ? content.replace(/^```json\s*|\s*```$/g, "") : content);
      }
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function save() {
    if (!q || busy || !draft.trim()) return;
    wait(true);
    try {
      if (variant) {
        const parsed = JSON.parse(draft);
        const [item] = questionSchema
          .array()
          .length(1)
          .parse(Array.isArray(parsed) ? parsed : [parsed]);
        await addQuestion({ ...q, ...item });
      } else await updateQuestion(q.id, { explanation: draft });
      edit("");
      show(t("assistant.saved"));
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="flex gap-2 py-4 items-center">
        <Bot size={18} />
        {configs.length ? (
          <Select
            aria-label={t("assistant.modelAria")}
            itemToStringLabel={labelFrom(
              configs.map((c) => ({
                value: c.id,
                label: `${c.model} · ${c.storage} · ${c.id.slice(0, 6)}`,
              })),
            )}
            value={id}
            onValueChange={(v) => v && choose(v)}
          >
            <SelectTrigger className="min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {configs.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.model} · {c.storage} · {c.id.slice(0, 6)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Link to="/settings">{t("assistant.addModel")}</Link>
        )}
        <Button
          variant="ghost"
          className="ml-auto"
          disabled={busy}
          onClick={() => {
            store([]);
            edit("");
          }}
        >
          <Trash2 />
          {t("assistant.clearHistory")}
        </Button>
      </div>
      {q && <p className="bg-muted p-4 rounded-md">{q.stem}</p>}
      <div className="max-h-[44vh] overflow-auto flex flex-col-reverse">
        {[...history].reverse().map((m, i) => (
          <article
            key={`${history.length - i}-${m.role}`}
            className="border-b py-4 whitespace-pre-wrap break-words leading-7"
          >
            <strong className="block text-xs text-muted-foreground">
              {m.role === "user"
                ? t("assistant.roleUser")
                : t("assistant.roleAssistant")}
            </strong>
            {m.content}
          </article>
        ))}
      </div>
      {q && draft && (
        <details className="my-4">
          <summary className="cursor-pointer">
            {variant ? t("assistant.previewVariant") : t("assistant.editDraft")}
          </summary>
          <Textarea
            className="my-2 w-full"
            rows={6}
            value={draft}
            onChange={(e) => edit(e.target.value)}
          />
          <Button disabled={busy} onClick={save}>
            <Save />
            {variant
              ? t("assistant.confirmVariant")
              : t("assistant.confirmExplanation")}
          </Button>
        </details>
      )}
      {notice && (
        <p role="status" className="my-3 break-words">
          {notice}
        </p>
      )}
      <div className="flex gap-2 flex-wrap my-4">
        {q && (
          <>
            <Button
              variant="outline"
              disabled={!id || busy}
              onClick={() => send(t("assistant.prompt.explain"))}
            >
              {t("assistant.generateExplanation")}
            </Button>
            <Button
              variant="outline"
              disabled={!id || busy}
              onClick={() => send(t("assistant.prompt.variant"), true)}
            >
              {t("assistant.generateVariant")}
            </Button>
          </>
        )}
        {prompts.map((p) => (
          <div key={p}>
            <Button variant="ghost" onClick={() => input(p)}>
              {p.slice(0, 14)}
            </Button>
            <Button
              aria-label={t("assistant.deletePreset")}
              variant="ghost"
              onClick={() => {
                const next = prompts.filter((v) => v !== p);
                localStorage.setItem(presets, JSON.stringify(next));
                setPrompts(next);
              }}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
      </div>
      <Textarea
        placeholder={t("assistant.placeholder")}
        className="w-full"
        rows={4}
        value={text}
        disabled={busy}
        onChange={(e) => input(e.target.value)}
      />
      <div className="flex justify-between mt-3">
        <Button
          disabled={!text.trim() || prompts.includes(text)}
          variant="outline"
          onClick={() => {
            localStorage.setItem(presets, JSON.stringify([...prompts, text]));
            setPrompts([...prompts, text]);
          }}
        >
          {t("assistant.savePreset")}
        </Button>
        <Button
          disabled={!id || busy || !text.trim()}
          onClick={() => send(text)}
        >
          <Send />
          {busy ? t("assistant.sending") : t("assistant.send")}
        </Button>
      </div>
    </>
  );
}
