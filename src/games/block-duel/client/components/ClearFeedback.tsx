import { clearLabel } from "../../logic/scoring";
import type { State } from "../../logic/types";
import styles from "../block-duel.module.css";

export default function ClearFeedback({ state }: { state: State | null }) {
  const event=state?.lastClear;
  const visible=event && (event.lines>0 || event.spin) && state.elapsed-event.at<3;
  return <div className={styles.feedback} role="status" aria-live="polite" aria-atomic="true">
    {visible && <span className={styles.clearBurst} key={event.id}><strong>{clearLabel(event)}</strong><span>+{event.points} điểm</span>
      {event.bonus && <span>Back-to-back ×{event.backToBack-1}</span>}
      {event.combo>0 && <span>{event.combo} combo</span>}
      {event.perfect && <span>Perfect Clear</span>}
    </span>}
  </div>;
}
