import { randomUUID, randomInt } from "node:crypto";
import {
  memoryCard,
  retention,
  reviewGain,
  type MemoryReview,
  type QuestionInput,
} from "@cramflow/shared";
import type {
  PracticeRepository,
  QuestionRepository,
  WorkspaceRepository,
} from "../repositories/interfaces";
import type { Practice, Snapshot } from "../types/practice";
import { InputError } from "./workspace";

export function memoryStats(
  questionIds: string[],
  sessions: Practice[],
  at: Date,
  examDate?: string,
) {
  const reviews = new Map<string, MemoryReview[]>();
  for (const session of sessions) {
    for (const [questionId, result] of Object.entries(session.results)) {
      if (!questionIds.includes(questionId) || new Date(result.at) > at)
        continue;
      const list = reviews.get(questionId) ?? [];
      list.push({ at: result.at, rating: result.rating as 1 | 2 | 3 | 4 });
      reviews.set(questionId, list);
    }
  }
  const target = examDate ? new Date(`${examDate}T23:59:59.999Z`) : at;
  const values = questionIds.map((id) =>
    retention(memoryCard(reviews.get(id) ?? []), at),
  );
  const examValues = questionIds.map((id) =>
    retention(memoryCard(reviews.get(id) ?? []), target),
  );
  const currentRetention = values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : 0;
  const examRetention = examValues.length
    ? examValues.reduce((sum, value) => sum + value, 0) / examValues.length
    : 0;
  return {
    currentRetention: Math.round(currentRetention * 100),
    examRetention: Math.round(examRetention * 100),
    studied: reviews.size,
    unstudied: questionIds.length - reviews.size,
    mastered: values.filter((value) => value >= 0.9).length,
    highRisk: questionIds.filter(
      (id, index) => reviews.has(id) && values[index] < 0.7,
    ).length,
    accuracy: (() => {
      const results = sessions.flatMap((session) =>
        Object.entries(session.results)
          .filter(
            ([id, result]) =>
              questionIds.includes(id) && new Date(result.at) <= at,
          )
          .map(([, result]) => result),
      );
      return results.length
        ? Math.round(
            (results.filter((result) => result.correct).length /
              results.length) *
              100,
          )
        : 0;
    })(),
  };
}

export function dailyQueue(
  questions: { id: string; bankId: string }[],
  projects: { id: string; examDate?: unknown }[],
  sessions: Practice[],
  now: Date,
) {
  const day = now.toISOString().slice(0, 10);
  const reviews = new Map<string, MemoryReview[]>();
  const completed = new Set<string>();
  for (const session of sessions) {
    for (const [id, result] of Object.entries(session.results)) {
      if (new Date(result.at) > now) continue;
      const entries = reviews.get(id) ?? [];
      entries.push({ at: result.at, rating: result.rating as 1 | 2 | 3 | 4 });
      reviews.set(id, entries);
      if (new Date(result.at).toISOString().slice(0, 10) === day)
        completed.add(id);
    }
  }
  const candidates = questions
    .filter((q) => !completed.has(q.id))
    .map((q) => {
      const project = projects.find((p) => p.id === q.bankId);
      const exam =
        typeof project?.examDate === "string"
          ? new Date(`${project.examDate}T23:59:59.999Z`)
          : new Date(now.getTime() + 7 * 86400000);
      const target = new Date(Math.max(now.getTime(), exam.getTime()));
      const card = memoryCard(reviews.get(q.id) ?? []);
      return {
        ...q,
        isNew: !card,
        gain: card ? reviewGain(card, now, target) : 0,
      };
    });
  const reviewedToday = questions.filter(
    (q) =>
      completed.has(q.id) &&
      reviews
        .get(q.id)
        ?.some((r) => new Date(r.at).toISOString().slice(0, 10) < day),
  ).length;
  const reviewed = candidates
    .filter((q) => !q.isNew)
    .sort((a, b) => b.gain - a.gain || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, 20 - reviewedToday));
  const learnedToday = questions.filter((q) => {
    const entries = reviews.get(q.id);
    return (
      entries?.length &&
      entries.every((r) => new Date(r.at).toISOString().slice(0, 10) === day)
    );
  }).length;
  const fresh = candidates
    .filter((q) => q.isNew)
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, Math.max(0, 10 - learnedToday));
  const queue = [...reviewed, ...fresh];
  return {
    day,
    queue,
    completed: questions.filter((q) => completed.has(q.id)).length,
    projects: projects.map((project) => ({
      id: project.id,
      remaining: queue.filter((q) => q.bankId === project.id).length,
      completed: questions.filter(
        (q) => q.bankId === project.id && completed.has(q.id),
      ).length,
    })),
  };
}

export function mistakeProgress(questionId: string, sessions: Practice[]) {
  const results = sessions
    .flatMap((s) => (s.results[questionId] ? [s.results[questionId]] : []))
    .sort((a, b) => a.at.localeCompare(b.at));
  let wrongCount = 0;
  let correctStreak = 0;
  let inMistakes = false;
  for (const result of results) {
    if (result.correct) {
      correctStreak++;
      if (correctStreak >= (result.wrongThreshold ?? 2)) inMistakes = false;
    } else {
      wrongCount++;
      correctStreak = 0;
      inMistakes = true;
    }
  }
  return { wrongCount, correctStreak, inMistakes };
}
function startInput(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new InputError("error.practice_invalid");
  const value = input as Record<string, unknown>;
  if (
    typeof value.bankId !== "string" ||
    !value.bankId ||
    !Array.isArray(value.ids) ||
    value.ids.length < 1 ||
    value.ids.length > 500 ||
    value.ids.some((id) => typeof id !== "string")
  )
    throw new InputError("error.practice_invalid");
  return {
    bankId: value.bankId,
    ids: value.ids as string[],
    daily: value.daily === true,
    shuffle: value.shuffle === true,
    shuffleOptions: value.shuffleOptions === true,
  };
}
function submissionInput(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new InputError("error.submission_invalid");
  const value = input as Record<string, unknown>;
  if (
    typeof value.questionId !== "string" ||
    !Array.isArray(value.answer) ||
    value.answer.length > 100 ||
    value.answer.some((answer) => typeof answer !== "string")
  )
    throw new InputError("error.submission_invalid");
  const rating = value.rating;
  if (
    rating !== undefined &&
    (!Number.isInteger(rating) ||
      (rating as number) < 1 ||
      (rating as number) > 4)
  )
    throw new InputError("error.submission_invalid");
  return {
    questionId: value.questionId,
    answer: value.answer as string[],
    rating: rating as number | undefined,
  };
}
function shuffled<T>(values: T[]) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function grade(
  question: QuestionInput,
  answer: string[],
  rating?: number,
) {
  if (question.type === "essay") {
    if (!rating) throw new InputError("error.rating_required");
    return { correct: rating >= 3, blanks: [], rating };
  }
  const blanks =
    question.type === "blank"
      ? question.answer.map(
          (value, index) => value.trim() === answer[index]?.trim(),
        )
      : [];
  const correct =
    question.type === "blank"
      ? blanks.every(Boolean) && answer.length === question.answer.length
      : answer.length === question.answer.length &&
        new Set(answer).size === answer.length &&
        answer.every((value) => question.answer.includes(value));
  return { correct, blanks, rating: correct ? 3 : 1 };
}
export function practiceService(
  repo: PracticeRepository,
  questions: QuestionRepository,
  workspace: WorkspaceRepository,
) {
  return {
    async start(userId: string, input: unknown) {
      const config = startInput(input);
      const all = await questions.list(userId);
      let snapshots: Snapshot[] = [];
      for (const id of [...new Set(config.ids)]) {
        const question = all.find(
          (q) => q.id === id && (config.daily || q.bankId === config.bankId),
        );
        if (!question) throw new InputError("error.question_not_found", 404);
        snapshots.push(structuredClone(question));
      }
      if (config.shuffle) snapshots = shuffled(snapshots);
      if (config.shuffleOptions)
        snapshots = snapshots.map((q) => {
          if (q.type !== "single" && q.type !== "multiple") return q;
          const order = shuffled(q.options.map((_, i) => i));
          return {
            ...q,
            options: order.map((i) => q.options[i]),
            answer: q.answer.map((a) =>
              String.fromCharCode(65 + order.indexOf(a.charCodeAt(0) - 65)),
            ),
          };
        });
      const session: Practice = {
        id: randomUUID(),
        bankId: config.bankId,
        questions: snapshots,
        cursor: 0,
        results: {},
        createdAt: new Date().toISOString(),
      };
      await repo.create(userId, session);
      return session;
    },
    async submit(userId: string, id: string, input: unknown) {
      const { questionId, answer, rating } = submissionInput(input);
      const { wrongThreshold } = await workspace.preferences(userId);
      const session = await repo.change(userId, id, (s) => {
        if (s.results[questionId]) return;
        const question = s.questions[s.cursor];
        if (!question || question.id !== questionId)
          throw new InputError("error.wrong_order", 409);
        s.results[questionId] = {
          answer,
          ...grade(question, answer, rating),
          wrongThreshold,
          at: new Date().toISOString(),
        };
      });
      if (!session) throw new InputError("error.practice_not_found", 404);
      return session;
    },
    async next(userId: string, id: string, questionId: unknown) {
      if (typeof questionId !== "string")
        throw new InputError("error.question_id_required");
      const session = await repo.change(userId, id, (s) => {
        if (s.questions[s.cursor]?.id === questionId && s.results[questionId])
          s.cursor++;
      });
      if (!session) throw new InputError("error.practice_not_found", 404);
      return session;
    },
  };
}
