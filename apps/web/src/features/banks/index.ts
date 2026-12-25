import type { MasteryStatus, QuestionType } from "@/model/mock-data";

export { ImportSources } from "./ImportSources";

export const types: QuestionType[] = [
  "single",
  "multiple",
  "truefalse",
  "blank",
  "essay",
];
export const statuses: MasteryStatus[] = [
  "stable",
  "borderline",
  "high_risk",
  "unseen",
];
type Search = Record<string, unknown>;
export function textSearch({ q }: Search): { q?: string } {
  return { q: typeof q === "string" ? q : undefined };
}
export function bankSearch(input: Search): { q?: string; layout?: "grid" } {
  return {
    ...textSearch(input),
    layout: input.layout === "grid" ? "grid" : undefined,
  };
}
export function questionSearch(input: Search): {
  q?: string;
  type?: QuestionType;
  status?: MasteryStatus;
} {
  return {
    ...textSearch(input),
    type: types.find((v) => v === input.type),
    status: statuses.find((v) => v === input.status),
  };
}
export function memorySearch({ at }: Search): { at?: string } {
  if (
    typeof at === "string" &&
    at >= new Date().toISOString().slice(0, 10) &&
    /^\d{4}-\d\d-\d\d$/.test(at) &&
    Number.isFinite(Date.parse(at)) &&
    new Date(at).toISOString().startsWith(at)
  )
    return { at };
  return { at: undefined };
}
