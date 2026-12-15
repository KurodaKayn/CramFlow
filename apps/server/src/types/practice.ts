import type { QuestionInput } from "@cramflow/shared";

export type Snapshot = QuestionInput & { id: string; bankId: string };
export type Practice = {
  id: string;
  bankId: string;
  planId?: string;
  questions: Snapshot[];
  cursor: number;
  createdAt: string;
  results: Record<
    string,
    {
      answer: string[];
      correct: boolean;
      blanks: boolean[];
      rating: number;
      wrongThreshold?: number;
      at: string;
    }
  >;
};
