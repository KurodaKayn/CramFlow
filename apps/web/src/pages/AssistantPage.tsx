import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bot, Send, Trash2, Save } from "lucide-react";
import {
  questionSchema,
  conversionPrompt,
  type Messages,
} from "@cramflow/shared";
import { Button } from "@/components/ui/button";
import { models, chat, type Model } from "@/lib/models";
import { useAppStore } from "@/model/store";
import type { Question } from "@/model/mock-data";
export function AssistantPage() {
  const { questions, owner } = useAppStore();
  const [params, setParams] = useSearchParams();
  const q = questions.find((q) => q.id === params.get("question"));
  return (
    <section className="mx-auto max-w-3xl text-sm">
      <select
        className="w-full border-b py-3"
        aria-label="关联题目"
        value={q?.id ?? ""}
        onChange={(e) => setParams({ question: e.target.value })}
      >
        <option value="">自由对话</option>
        {questions.map((q) => (
          <option value={q.id} key={q.id}>
            {q.stem.slice(0, 90)}
          </option>
        ))}
      </select>
      <Thread key={`${owner}:${q?.id}`} owner={owner} q={q} />
    </section>
  );
}
function Thread({ owner, q }: { owner: string; q?: Question }) {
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
        ? `题目：${JSON.stringify(questionSchema.parse(q))}\n`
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
      show("已保存到题库");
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
          <select
            className="min-w-0"
            aria-label="对话模型"
            value={id}
            onChange={(e) => choose(e.target.value)}
          >
            {configs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.model} · {c.storage} · {c.id.slice(0, 6)}
              </option>
            ))}
          </select>
        ) : (
          <Link to="/settings">添加模型</Link>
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
          清空记录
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
              {m.role === "user" ? "我" : "AI 助手"}
            </strong>
            {m.content}
          </article>
        ))}
      </div>
      {q && draft && (
        <details className="my-4">
          <summary className="cursor-pointer">
            {variant ? "预览变式题 JSON" : "编辑解析草稿"}
          </summary>
          <textarea
            className="border my-2 w-full p-3"
            rows={6}
            value={draft}
            onChange={(e) => edit(e.target.value)}
          />
          <Button disabled={busy} onClick={save}>
            <Save />
            {variant ? "确认新增变式题" : "确认覆盖原解析"}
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
              onClick={() => send("解释本题的答案和关键步骤。")}
            >
              生成解析
            </Button>
            <Button
              variant="outline"
              disabled={!id || busy}
              onClick={() => send("出一道同知识点的变式题，仅返回一题。", true)}
            >
              生成变式
            </Button>
          </>
        )}
        {prompts.map((p) => (
          <div key={p}>
            <Button variant="ghost" onClick={() => input(p)}>
              {p.slice(0, 14)}
            </Button>
            <Button
              aria-label="删除预设"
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
      <textarea
        placeholder="输入问题…"
        className="border rounded-md w-full p-4"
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
          保存为预设
        </Button>
        <Button
          disabled={!id || busy || !text.trim()}
          onClick={() => send(text)}
        >
          <Send />
          {busy ? "处理中…" : "发送"}
        </Button>
      </div>
    </>
  );
}
