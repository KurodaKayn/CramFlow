import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowUp,
  Bot,
  Check,
  ChevronDown,
  Clock3,
  LibraryBig,
  MessageSquarePlus,
  Search,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useAppStore } from "@/model/store";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}
interface ChatSession {
  id: string;
  title: string;
  time: string;
  messages: Message[];
}

const initialSessions: ChatSession[] = [
  {
    id: "s1",
    title: "TCP 三次握手与四次挥手",
    time: "今天",
    messages: [
      {
        id: "m1",
        role: "assistant",
        content:
          "我是你的学习助手。可以基于复习项目和具体题目，帮你拆解概念、比较易混点或生成变式题。\n\n今天想先攻克哪个知识点？",
      },
    ],
  },
  {
    id: "s2",
    title: "进程调度算法总结",
    time: "昨天",
    messages: [
      {
        id: "m2",
        role: "assistant",
        content: "我们把 FCFS、SJF、RR 和 HRRN 放在同一张对照表里复习吧。",
      },
    ],
  },
  {
    id: "s3",
    title: "浏览器事件循环追问",
    time: "周二",
    messages: [
      {
        id: "m3",
        role: "assistant",
        content: "微任务会在当前宏任务结束后、下一次渲染前清空。",
      },
    ],
  },
];
const presets = [
  "通用学习辅导",
  "苏格拉底式追问",
  "易混概念辨析",
  "模拟考官提问",
];

export function AssistantPage() {
  const banks = useAppStore((state) => state.banks);
  const allQuestions = useAppStore((state) => state.questions);
  const [sessions, setSessions] = useState(initialSessions);
  const [selectedId, setSelectedId] = useState("s1");
  const [query, setQuery] = useState("");
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [preset, setPreset] = useState(presets[0]!);
  const [bankId, setBankId] = useState("");
  const [questionId, setQuestionId] = useState("");
  const selected =
    sessions.find((session) => session.id === selectedId) ?? sessions[0]!;
  const contextQuestions = useMemo(
    () => allQuestions.filter((question) => question.bankId === bankId),
    [allQuestions, bankId],
  );

  const appendReply = (sessionId: string, text: string) => {
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
    };
    setSessions((previous) =>
      previous.map((session) =>
        session.id === sessionId
          ? { ...session, messages: [...session.messages, userMessage] }
          : session,
      ),
    );
    setTyping(true);
    window.setTimeout(() => {
      const reply: Message = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: `可以从三个层次理解"${text}"：\n\n**1. 先抓定义**\n明确它解决什么问题，以及成立的必要条件。不要先背选项，先用自己的话复述。\n\n**2. 找一组对照**\n把它与最容易混淆的概念并排比较，重点关注主体、触发时机和结果。\n\n**3. 用一道题验证**\n试着解释为什么其他选项不成立。能排除错误选项，通常比只记住正确答案更可靠。\n\n这是一段本地 Mock 回复，不会请求任何模型 API。`,
      };
      setSessions((previous) =>
        previous.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                title:
                  session.messages.length <= 1
                    ? text.slice(0, 24)
                    : session.title,
                messages: [...session.messages, reply],
              }
            : session,
        ),
      );
      setTyping(false);
    }, 650);
  };

  const send = (event?: FormEvent) => {
    event?.preventDefault();
    if (!input.trim() || typing) return;
    appendReply(selected.id, input.trim());
    setInput("");
  };

  const newSession = () => {
    const id = `session-${Date.now()}`;
    setSessions((previous) => [
      {
        id,
        title: "新的学习对话",
        time: "刚刚",
        messages: [
          {
            id: `welcome-${Date.now()}`,
            role: "assistant",
            content:
              "新对话已准备好。选择一个复习项目，或直接输入你正在纠结的问题。",
          },
        ],
      },
      ...previous,
    ]);
    setSelectedId(id);
  };

  const filteredSessions = sessions.filter((session) =>
    session.title.includes(query),
  );

  return (
    <div className="page-enter">
      <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-0 lg:gap-6">
        <aside className="lg:border-r lg:border-border lg:pr-6">
          <Button
            variant="outline"
            className="w-full justify-start mb-3"
            onClick={newSession}
          >
            <MessageSquarePlus className="size-4" />
            新建对话
          </Button>
          <div className="relative mb-3">
            <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索历史对话…"
              className="h-9 pl-9"
            />
          </div>
          <div className="nice-scrollbar max-h-[calc(100vh-280px)] lg:max-h-[calc(100vh-240px)] space-y-1 overflow-y-auto">
            {filteredSessions.map((session) => (
              <button
                type="button"
                key={session.id}
                onClick={() => setSelectedId(session.id)}
                className={cn(
                  "w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-muted",
                  selected.id === session.id && "bg-muted",
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "line-clamp-1 flex-1 text-xs font-medium",
                      selected.id === session.id && "text-foreground",
                    )}
                  >
                    {session.title}
                  </span>
                  <Clock3 className="size-3 text-muted-foreground" />
                </div>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {session.time} · {session.messages.length} 条
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className="mt-6 lg:mt-0 flex min-h-[600px] min-w-0 flex-col">
          <div className="nice-scrollbar flex-1 space-y-5 overflow-y-auto">
            {selected.messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-3",
                  message.role === "user" && "flex-row-reverse",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full",
                    message.role === "assistant"
                      ? "bg-primary/10 text-primary"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {message.role === "assistant" ? (
                    <Bot className="size-3.5" />
                  ) : (
                    <User className="size-3.5" />
                  )}
                </span>
                <div
                  className={cn(
                    "max-w-[78%] rounded-lg px-3.5 py-2.5 text-[13px] leading-6 whitespace-pre-wrap",
                    message.role === "assistant"
                      ? "bg-muted/55 text-foreground"
                      : "bg-primary text-primary-foreground",
                  )}
                >
                  {message.content}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex items-center gap-3">
                <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Bot className="size-3.5" />
                </span>
                <div className="flex gap-1 rounded-lg bg-muted/55 px-3 py-2">
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:120ms]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:240ms]" />
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 border-t pt-4">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span>上下文：</span>
              <select
                value={bankId}
                onChange={(event) => {
                  setBankId(event.target.value);
                  setQuestionId("");
                }}
                className="h-7 rounded-md border bg-background px-2 text-[11px]"
              >
                <option value="">不关联项目</option>
                {banks.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.name}
                  </option>
                ))}
              </select>
              {bankId && (
                <select
                  value={questionId}
                  onChange={(event) => setQuestionId(event.target.value)}
                  className="h-7 rounded-md border bg-background px-2 text-[11px]"
                >
                  <option value="">关联具体题目（可选）</option>
                  {contextQuestions.map((question) => (
                    <option key={question.id} value={question.id}>
                      {question.stem.slice(0, 28)}
                    </option>
                  ))}
                </select>
              )}
              <Badge variant="secondary" className="hidden text-[10px] sm:flex">
                <LibraryBig />
                {banks.find((bank) => bank.id === bankId)?.name ?? "未关联项目"}
              </Badge>
            </div>

            <div className="mb-3 flex gap-2 overflow-x-auto">
              {[
                "帮我辨析 TCP 握手和挥手",
                "出一道操作系统变式题",
                "用例子解释事件循环",
              ].map((suggestion) => (
                <button
                  type="button"
                  key={suggestion}
                  onClick={() => {
                    if (!typing) appendReply(selected.id, suggestion);
                  }}
                  className="shrink-0 rounded-full border px-3 py-1 text-[11px] text-muted-foreground transition hover:border-primary/30 hover:text-primary"
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <form
              onSubmit={send}
              className="flex items-end gap-2 border rounded-lg p-2"
            >
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px]"
                    >
                      <Bot />
                      {preset}
                      <ChevronDown />
                    </Button>
                  }
                />
                <DropdownMenuContent align="start">
                  {presets.map((item) => (
                    <DropdownMenuItem
                      key={item}
                      onClick={() => setPreset(item)}
                    >
                      {item}
                      {preset === item && <Check className="ml-auto" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
                placeholder="输入问题，Enter 发送，Shift+Enter 换行…"
                className="nice-scrollbar flex-1 resize-none bg-transparent px-1 py-1 text-xs leading-6 outline-none"
                rows={1}
              />
              <Button
                type="submit"
                size="icon-sm"
                disabled={!input.trim() || typing}
                aria-label="发送消息"
              >
                <ArrowUp />
              </Button>
            </form>
            <p className="mt-2 text-center text-[9px] text-muted-foreground">
              AI 可能犯错，请结合教材与解析核对 · 当前为纯 Mock 交互
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
