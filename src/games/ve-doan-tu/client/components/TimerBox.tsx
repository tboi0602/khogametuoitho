import styles from "../match/match.module.css";

export function TimerBox({ secondsLeft, totalSeconds, warn }: {
  secondsLeft: number | null;
  totalSeconds: number;
  /** Turn red for the last ten seconds. */
  warn: boolean;
}) {
  if (secondsLeft === null) return null;
  const pct = totalSeconds > 0 ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100)) : 0;
  return (
    <div className={`${styles.timer} ${warn && secondsLeft <= 10 ? styles.urgent : ""}`} role="timer" aria-label={`Còn ${secondsLeft} giây`}>
      {secondsLeft}
      <i aria-hidden="true" style={{ width: `${pct}%` }} />
    </div>
  );
}
