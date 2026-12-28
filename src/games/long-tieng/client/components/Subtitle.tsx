import type { DubLine } from "../../logic/types";
import styles from "../game.module.css";

export type SubtitleItem = { line: DubLine; speaker?: string };

/**
 * Vietnamese subtitles over the clip, with each line as heard underneath when it differs.
 * Lines can overlap (several people talking at once), so every line being said shows.
 */
export function Subtitle({ items }: { items: readonly SubtitleItem[] }) {
  if (!items.length) return null;
  return <div className={styles.subtitle} aria-live="polite">
    {items.map(({ line, speaker }) => <div key={line.id}>
      <p>{speaker && <b>{speaker}: </b>}{line.vi || line.text}</p>
      {line.text && line.text !== line.vi && <small>{line.text}</small>}
    </div>)}
  </div>;
}

/** Every line being said at `time`, earliest first. */
export const linesAt = (lines: readonly DubLine[], time: number) => lines.filter(l => time >= l.start && time < l.end);
/** The first line being said at `time`. */
export const lineAt = (lines: readonly DubLine[], time: number) => lines.find(l => time >= l.start && time < l.end);
