export function confusablePairs<
  T extends { id: string; stem: string; tags: readonly string[] },
>(items: readonly T[]) {
  const index = new Map<string, T[]>();
  const result = new Map<string, [T, T]>();
  const features = items.map((q) => {
    const chars = Array.from(
      q.stem.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),
    );
    const keys = new Set(chars.slice(1).map((c, i) => chars[i] + c));
    for (const key of keys) {
      const list = index.get(key) ?? [];
      list.push(q);
      index.set(key, list);
    }
    return { q, keys };
  });
  for (const { q, keys } of features) {
    const scores = new Map<T, number>();
    for (const key of keys)
      for (const p of index.get(key) ?? [])
        if (p !== q) scores.set(p, (scores.get(p) ?? 0) + 1);
    const best = Array.from(scores)
      .filter(([, n]) => n >= 2)
      .map(([p, n]) => ({
        p,
        score: n + Number(q.tags.some((t) => p.tags.includes(t))),
      }))
      .sort((a, b) => b.score - a.score || a.p.id.localeCompare(b.p.id))[0];
    if (best && best.score >= 3)
      result.set([best.p.id, q.id].sort().join(":"), [best.p, q]);
  }
  return Array.from(result.values());
}
