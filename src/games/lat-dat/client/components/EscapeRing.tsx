import { ESCAPE_PRESSES } from "../../logic/solo/escape";
import s from "./solo.module.css";

export function EscapeRing({ presses }: { presses: number }) {
  return (
    <div
      className={s.escapeRing}
      role="progressbar"
      aria-label="Nhấn E liên tục để gỡ tay"
      aria-valuemin={0}
      aria-valuemax={ESCAPE_PRESSES}
      aria-valuenow={presses}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#10243bdb" stroke="#10243b" strokeWidth="2" />
        <circle cx="32" cy="32" r="27" fill="none" stroke="#ffffff5c" strokeWidth="4" />
        <circle
          cx="32" cy="32" r="27" fill="none" stroke="#ffdb67" strokeWidth="5"
          transform="rotate(-90 32 32)" pathLength={ESCAPE_PRESSES}
          strokeDasharray={ESCAPE_PRESSES} strokeDashoffset={ESCAPE_PRESSES - presses}
        />
      </svg>
      <kbd key={presses}>E</kbd>
      <small>{presses}/{ESCAPE_PRESSES}</small>
    </div>
  );
}
