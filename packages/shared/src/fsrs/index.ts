import { createEmptyCard, fsrs, type Card, type Grade } from "ts-fsrs";

const scheduler = fsrs({ enable_fuzz: false });
export type MemoryReview = { at: string; rating: number };
export function memoryCard(reviews: MemoryReview[]): Card | null {
  let card: Card | null = null;
  for (const review of [...reviews].sort((a, b) => a.at.localeCompare(b.at))) {
    const at = new Date(review.at);
    card = scheduler.next(
      card ?? createEmptyCard(at),
      at,
      review.rating as Grade,
    ).card;
  }
  return card;
}
export function retention(card: Card | null, at: Date): number {
  if (!card?.last_review) return 0;
  return scheduler.get_retrievability(
    card,
    new Date(Math.max(at.getTime(), card.last_review.getTime())),
    false,
  );
}
export function reviewGain(card: Card, now: Date, target: Date): number {
  const reviewed = scheduler.next(card, now, 3).card;
  return Math.max(0, retention(reviewed, target) - retention(card, target));
}
