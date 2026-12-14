import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Builds an `itemToStringLabel` resolver for base-ui Select/Combobox so the
 * trigger renders the same label as the selected option instead of the raw
 * value. Pair it with an options list of `{ value, label }`.
 */
export function labelFrom<T extends string | number>(
  options: readonly { value: T; label: string }[],
): (value: string) => string {
  return (value) =>
    options.find((o) => String(o.value) === String(value))?.label ??
    String(value);
}
