import { Clock } from "@phosphor-icons/react";
import styles from "../layout.module.css";

export function TimerBox({ secondsLeft, totalSeconds, warn }: {
  secondsLeft: number | null;
  totalSeconds: number;
  /** Turn red for the last ten seconds. */
  warn: boolean;
}) {
  if (secondsLeft === null) return null;
  const urgent = warn && secondsLeft <= 10;
  const pct = totalSeconds > 0 ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100)) : 0;
  return (
    <div className={`${styles.timerBox} ${urgent ? styles.timerUrgent : ""}`}>
      <Clock size={17} weight="bold" aria-hidden="true" />
      <span className={styles.timerValue}>{secondsLeft}s</span>
      <div className={styles.timerTrack} aria-hidden="true">
        <div className={styles.timerFill} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
