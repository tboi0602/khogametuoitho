/**
 * Reads a time typed by the host: "12.5", "12,5", "0:12.5" or "1:02". Returns seconds, or null
 * when the text is not a time.
 */
export function parseClock(text: string): number | null {
  const match = /^\s*(?:(\d{1,3})\s*:\s*)?(\d{1,4}(?:[.,]\d*)?)\s*$/.exec(text);
  if (!match) return null;
  const minutes = match[1] ? Number(match[1]) : 0;
  const seconds = Number(match[2].replace(",", "."));
  if (match[1] && seconds >= 60) return null;
  const total = minutes * 60 + seconds;
  return Number.isFinite(total) ? total : null;
}
