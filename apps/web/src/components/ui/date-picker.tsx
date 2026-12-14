import * as React from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarIcon } from "lucide-react";
import { format, startOfDay } from "date-fns";
import { enUS, zhCN, type Locale } from "date-fns/locale";
import type { DayPicker } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type DatePickerComponents = NonNullable<
  React.ComponentProps<typeof DayPicker>["components"]
>;

// Year/month dropdown range: 10 years before/after the year the app loads.
// Computed once at module load (not during render) to stay React-pure.
const CURRENT_YEAR = new Date().getFullYear();
const START_MONTH = new Date(CURRENT_YEAR - 10, 0);
const END_MONTH = new Date(CURRENT_YEAR + 10, 11);

/** Parse a `yyyy-MM-dd` string into a local-midnight Date, or undefined. */
function parseDateKey(value: string): Date | undefined {
  if (!value) return undefined;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
}

/** Format a Date back into a `yyyy-MM-dd` string. */
function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/**
 * Day button that does not steal focus on pointer down, so selecting a date
 * closes the popover cleanly (base-ui would otherwise reopen it because focus
 * moved into the popover content). Click selection is unaffected.
 */
function DatePickerDayButton(
  props: React.ComponentProps<typeof CalendarDayButton>,
) {
  return (
    <CalendarDayButton
      {...props}
      onMouseDown={(event) => {
        event.preventDefault();
        props.onMouseDown?.(event);
      }}
    />
  );
}

/**
 * Year/month navigation dropdown rendered with the shadcn Select instead of
 * the native `<select>` react-day-picker uses by default. Bridges the
 * controlled contract (`value` is a number, `onChange` reads
 * `event.target.value`) to the Select's string-based `value`/`onValueChange`.
 */
function CalendarDropdown({
  options,
  value,
  onChange,
  disabled,
  className,
  style,
  "aria-label": ariaLabel,
}: React.ComponentProps<NonNullable<DatePickerComponents["Dropdown"]>>) {
  return (
    <Select
      value={value != null ? String(value) : undefined}
      disabled={disabled}
      onValueChange={(v) =>
        onChange?.({
          target: { value: v },
        } as React.ChangeEvent<HTMLSelectElement>)
      }
    >
      <SelectTrigger
        aria-label={ariaLabel}
        style={style}
        className={cn(
          "h-(--cell-size) border-0 bg-transparent px-2 text-sm font-medium shadow-none hover:bg-muted focus-visible:ring-1",
          className,
        )}
      >
        <SelectValue>
          {(v) => options?.find((o) => String(o.value) === v)?.label ?? ""}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options?.map((opt) => (
          <SelectItem
            key={opt.value}
            value={String(opt.value)}
            disabled={opt.disabled}
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function DatePicker({
  value,
  onChange,
  min,
  placeholder,
  className,
}: {
  /** Selected date as `yyyy-MM-dd`, empty string when unset. */
  value: string;
  onChange: (value: string) => void;
  /** Disable dates earlier than this `yyyy-MM-dd`. */
  min?: string;
  placeholder?: string;
  className?: string;
}) {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const locale: Locale = i18n.language === "en" ? enUS : zhCN;
  const selected = parseDateKey(value);
  const minDate = min ? parseDateKey(min) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            className={cn(
              "justify-start gap-2 text-left font-normal",
              className,
            )}
          >
            <CalendarIcon className="size-4 shrink-0" />
            {selected ? (
              <span>{toDateKey(selected)}</span>
            ) : (
              <span className="text-muted-foreground">{placeholder}</span>
            )}
          </Button>
        }
      />
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          components={{
            DayButton: DatePickerDayButton,
            Dropdown: CalendarDropdown,
          }}
          captionLayout="dropdown"
          startMonth={START_MONTH}
          endMonth={END_MONTH}
          onSelect={(date) => {
            onChange(date ? toDateKey(date) : "");
            setOpen(false);
          }}
          disabled={
            minDate
              ? (date) => startOfDay(date) < startOfDay(minDate)
              : undefined
          }
          locale={locale}
        />
      </PopoverContent>
    </Popover>
  );
}
