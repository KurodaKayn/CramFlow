import { createElement, type CSSProperties, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { resolveBankIcon } from "@/config/bank-appearance";
import { cn } from "@/lib/utils";

export function PageHeader({ title }: { title: string }) {
  return <h1 className="sr-only">{title}</h1>;
}

export function StatCard({
  label,
  value,
  suffix,
  note,
  icon: Icon,
  trend,
  accent,
}: {
  label: string;
  value: string | number;
  suffix?: string;
  note: string;
  icon: LucideIcon;
  trend?: "up" | "down";
  accent?: string;
}) {
  const TrendIcon = trend === "down" ? ArrowDownRight : ArrowUpRight;
  return (
    <div className="min-w-0 py-4 pr-3 [overflow-wrap:anywhere]">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-3.5" style={{ color: accent }} />
        {label}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-heading text-[28px] tabular-nums leading-none font-medium tracking-[-0.045em]">
          {value}
        </span>
        {suffix && (
          <span className="text-xs text-muted-foreground">{suffix}</span>
        )}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        {trend && (
          <TrendIcon
            className={cn("size-3", trend === "down" && "text-[#b66d4d]")}
          />
        )}
        <span>{note}</span>
      </div>
    </div>
  );
}

export function ProgressBar({
  value,
  color,
  className,
}: {
  value: number;
  color?: string;
  className?: string;
}) {
  return (
    <Progress
      value={Math.min(100, Math.max(0, value))}
      className={cn(
        "[&_[data-slot=progress-track]]:h-1",
        color && "[&_[data-slot=progress-indicator]]:bg-(--bar-color)",
        className,
      )}
      style={color ? ({ "--bar-color": color } as CSSProperties) : undefined}
    />
  );
}

export function BankMark({
  icon,
  color,
  size = "md",
}: {
  icon?: string;
  color: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg font-medium",
        size === "sm" && "size-8 rounded-lg",
        size === "md" && "size-11",
        size === "lg" && "size-14 rounded-2xl",
      )}
      style={{ backgroundColor: `${color}14`, color }}
    >
      {createElement(resolveBankIcon(icon), {
        className: cn(
          size === "sm" && "size-4",
          size === "md" && "size-5",
          size === "lg" && "size-6",
        ),
      })}
    </div>
  );
}

export function ScoreRing({
  value,
  size = 116,
  stroke = 9,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg className="-rotate-90" width={size} height={size} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--primary)"
          strokeLinecap="round"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
        />
      </svg>
      <div className="absolute text-center">
        <div className="font-heading text-2xl font-semibold tracking-[-0.05em]">
          {value}
        </div>
        {label && (
          <div className="mt-0.5 text-[10px] text-muted-foreground">
            {label}
          </div>
        )}
      </div>
    </div>
  );
}

export function SectionTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold tracking-[-0.01em]">{title}</h2>
        {description && (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
