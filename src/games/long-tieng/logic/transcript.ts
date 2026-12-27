import { MAX_LINES, type DubLine } from "./types";
import { MIN_LINE_SECONDS } from "./pack";

/** One piece of speech the Worker heard, as Whisper returns it. */
export type HeardSegment = { start: number; end: number; text: string; words?: { word: string; start: number; end: number }[] };

/** A line longer than this is cut at the longest pause between its words. */
const LONG_LINE = 7;

function cut(segment: HeardSegment): HeardSegment[] {
  const words = segment.words?.filter(w => w.word.trim()) ?? [];
  if (segment.end - segment.start <= LONG_LINE || words.length < 4) return [segment];
  let at = -1, gap = -1;
  for (let i = 1; i < words.length - 1; i++) {
    const pause = words[i].start - words[i - 1].end;
    const balance = Math.min(i, words.length - i);
    if (balance >= 2 && pause > gap) { gap = pause; at = i; }
  }
  if (at < 0) return [segment];
  const piece = (from: number, to: number): HeardSegment => ({
    start: words[from].start, end: words[to - 1].end,
    text: words.slice(from, to).map(w => w.word.trim()).join(" "), words: words.slice(from, to),
  });
  return [...cut(piece(0, at)), ...cut(piece(at, words.length))];
}

/** Turns what the Worker heard into editable lines: cut long ones, drop empty ones, no overlaps. */
export function linesFromSegments(segments: readonly HeardSegment[], duration: number, role: string): DubLine[] {
  const pieces = segments
    .filter(s => Number.isFinite(s.start) && Number.isFinite(s.end) && s.text.trim())
    .flatMap(cut)
    .sort((a, b) => a.start - b.start);
  const lines: DubLine[] = [];
  for (const piece of pieces) {
    const previous = lines.at(-1);
    let start = Math.max(0, piece.start, previous ? previous.end : 0);
    const end = Math.min(duration, Math.max(piece.end, start + MIN_LINE_SECONDS));
    if (end - start < MIN_LINE_SECONDS) {
      if (!previous) continue;
      previous.text += " " + piece.text.trim();
      previous.vi = previous.text;
      continue;
    }
    start = Math.round(start * 100) / 100;
    const text = piece.text.replace(/\s+/g, " ").trim();
    lines.push({ id: "l" + (lines.length + 1), start, end: Math.round(end * 100) / 100, text, vi: text, role });
    if (lines.length >= MAX_LINES) break;
  }
  return lines;
}
