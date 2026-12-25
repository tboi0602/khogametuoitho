/** "2–10" for an unbroken range of player counts, otherwise the counts one by one. */
export function playerCounts(counts: readonly number[]) {
  const unbroken = counts.length > 2 && counts.every((n, i) => n === counts[0] + i);
  return unbroken ? `${counts[0]}–${counts.at(-1)}` : counts.join(", ");
}
