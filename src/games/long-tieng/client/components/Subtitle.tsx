import type { DubLine } from "../../logic/types";
import styles from "../game.module.css";

/** Vietnamese subtitle over the clip, with the line as heard underneath when it differs. */
export function Subtitle({ line, speaker }: { line: DubLine | undefined; speaker?: string }) {
  if (!line) return null;
  return <div className={styles.subtitle} aria-live="polite">
    <p>{speaker && <b>{speaker}: </b>}{line.vi || line.text}</p>
    {line.text && line.text !== line.vi && <small>{line.text}</small>}
  </div>;
}

export const lineAt = (lines: readonly DubLine[], time: number) => lines.find(l => time >= l.start && time < l.end);
