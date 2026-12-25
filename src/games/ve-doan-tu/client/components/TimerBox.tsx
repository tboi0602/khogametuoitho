import styles from "../match/match.module.css";

/** Length of the ring the time runs around. */
const RING = 2 * Math.PI * 26;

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
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <circle cx="36" cy="36" r="33" fill="#fff" stroke="#b9c3e0" strokeWidth="3" />
        <circle cx="36" cy="36" r="26" fill="none" stroke="#e4e6f2" strokeWidth="7" />
        <circle cx="36" cy="36" r="26" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={`${(RING * pct) / 100} ${RING}`} transform="rotate(-90 36 36)" />
      </svg>
      <span>{secondsLeft}</span>
    </div>
  );
}
