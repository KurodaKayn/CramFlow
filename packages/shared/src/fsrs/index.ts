import { createEmptyCard, fsrs, type Card, type Grade } from "ts-fsrs";

const scheduler = fsrs({ enable_fuzz: false });
export type MemoryReview = { at: string; rating: 1 | 2 | 3 | 4 };
export function memoryCard(reviews: MemoryReview[]): Card | null {
  let card: Card | null = null;
  for (const review of [...reviews].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  )) {
    const at = new Date(review.at);
    if (Number.isNaN(at.getTime())) throw new RangeError("Invalid review date");
    if (
      !Number.isInteger(review.rating) ||
      review.rating < 1 ||
      review.rating > 4
    )
      throw new RangeError("Invalid review rating");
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
