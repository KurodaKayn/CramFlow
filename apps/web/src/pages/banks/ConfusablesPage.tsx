import { useState } from "react";
import { ArrowRight, Columns2, Eye, Lightbulb, Play } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, ProgressBar } from "@/components/shared";
import { cn } from "@/lib/utils";

const groups = [
  {
    id: "g1",
    title: "三次握手 vs. 四次挥手",
    similarity: 91,
    count: 6,
    leftLabel: "建立连接",
    rightLabel: "释放连接",
    left: "TCP 三次握手过程中，第二次握手报文的标志位是什么？",
    right: "TCP 四次挥手过程中，第二次挥手报文表示什么？",
    leftKey: "第二次：服务器返回 SYN + ACK",
    rightKey: "第二次：服务器返回 ACK",
    difference: "连接建立需要双方同步序列号；连接释放则是双向分别确认关闭。",
    tag: "TCP",
  },
  {
    id: "g2",
    title: "进程 vs. 线程",
    similarity: 86,
    count: 4,
    leftLabel: "资源分配单位",
    rightLabel: "CPU 调度单位",
    left: "操作系统中，进程是资源分配的基本单位。",
    right: "操作系统中，线程是 CPU 调度的基本单位。",
    leftKey: "进程拥有独立的地址空间",
    rightKey: "同一进程的线程共享地址空间",
    difference: "进程强调资源边界与隔离；线程强调执行流与调度。",
    tag: "进程管理",
  },
  {
    id: "g3",
    title: "宏任务 vs. 微任务",
    similarity: 82,
    count: 5,
    leftLabel: "宏任务",
    rightLabel: "微任务",
    left: "setTimeout 的回调会进入宏任务队列。",
    right: "Promise.then 的回调会进入微任务队列。",
    leftKey: "每轮事件循环取一个宏任务",
    rightKey: "宏任务结束后清空微任务队列",
    difference: "微任务会在当前宏任务之后、渲染与下一个宏任务之前执行。",
    tag: "事件循环",
  },
];

export function ConfusablesPage() {
  const { bankId } = useParams();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState("g1");
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const group = groups.find((item) => item.id === selectedId)!;

  return (
    <div>
      <PageHeader
        title="易混辨析"
        description="把语义相近、容易记串台的题放在一起，通过差异对照而不是重复背诵来建立边界。"
        actions={
          <Button
            onClick={() =>
              navigate(`/banks/${bankId}/practice?mode=confusables`)
            }
          >
            <Play />
            开始对比练习
          </Button>
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[330px_minmax(0,1fr)]">
        <Card className="border-0 ring-border/80">
          <CardContent className="p-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-xs font-semibold">检测到 3 组易混内容</span>
              <Badge variant="secondary">Mock 检测</Badge>
            </div>
            <div className="space-y-2">
              {groups.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    "w-full rounded-xl border p-4 text-left transition hover:border-primary/30",
                    selectedId === item.id &&
                      "border-primary/40 bg-primary/[0.05]",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Columns2 className="size-4 text-primary" />
                    <span className="flex-1 text-xs font-semibold">
                      {item.title}
                    </span>
                    <ArrowRight className="size-3.5 text-muted-foreground" />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>{item.count} 道相关题</span>
                    <span>相似度 {item.similarity}%</span>
                  </div>
                  <ProgressBar value={item.similarity} className="mt-2" />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card className="border-0 ring-border/80">
            <CardContent className="p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge>{group.tag}</Badge>
                    <span className="text-xs text-muted-foreground">
                      相似度 {group.similarity}%
                    </span>
                  </div>
                  <h2 className="mt-3 text-base font-semibold">
                    {group.title}
                  </h2>
                </div>
                <Button
                  variant={differencesOnly ? "default" : "outline"}
                  size="sm"
                  onClick={() => setDifferencesOnly((value) => !value)}
                >
                  <Eye />
                  {differencesOnly ? "查看完整对照" : "只看关键差异"}
                </Button>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border bg-card p-5">
                  <Badge variant="secondary">{group.leftLabel}</Badge>
                  {!differencesOnly && (
                    <p className="mt-4 text-sm leading-7">{group.left}</p>
                  )}
                  <div className="mt-4 rounded-xl bg-primary/[0.06] p-4 text-xs leading-6 text-primary">
                    <Lightbulb className="mb-2 size-4" />
                    <mark className="bg-transparent font-semibold">
                      {group.leftKey}
                    </mark>
                  </div>
                </div>
                <div className="rounded-2xl border bg-card p-5">
                  <Badge variant="outline">{group.rightLabel}</Badge>
                  {!differencesOnly && (
                    <p className="mt-4 text-sm leading-7">{group.right}</p>
                  )}
                  <div className="mt-4 rounded-xl bg-[#d18b38]/[0.08] p-4 text-xs leading-6 text-[#a56b28]">
                    <Columns2 className="mb-2 size-4" />
                    <mark className="bg-transparent font-semibold">
                      {group.rightKey}
                    </mark>
                  </div>
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-dashed p-4">
                <div className="text-xs font-semibold">记忆边界</div>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">
                  {group.difference}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-primary/15 bg-primary/[0.035]">
            <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div>
                <div className="text-sm font-semibold">
                  对比之后，立即验证一下
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  系统会交替出现这两类题，确认你真正记住了差异。
                </p>
              </div>
              <Button
                onClick={() =>
                  navigate(`/banks/${bankId}/practice?mode=confusables`)
                }
              >
                练习这组易混题
                <ArrowRight />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
