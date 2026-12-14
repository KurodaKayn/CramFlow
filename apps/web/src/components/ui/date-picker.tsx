import * as React from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarIcon } from "lucide-react";
import { format, startOfDay } from "date-fns";
import { enUS, zhCN, type Locale } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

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
          components={{ DayButton: DatePickerDayButton }}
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
