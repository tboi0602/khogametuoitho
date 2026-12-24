import type { InputAction } from "../../logic/actions";

const MIN_GAP_MS = 33;
const KEEPALIVE_MS = 120;

const changed = (a: InputAction, b: InputAction) =>
  a.mx !== b.mx || a.mz !== b.mz || a.l !== b.l || a.r !== b.r || a.j !== b.j ||
  Math.abs(a.yaw - b.yaw) > 0.01 || Math.abs(a.pitch - b.pitch) > 0.01;

/** Guest side: throttle motion to ~30 Hz, but forward button edges immediately. */
export function inputSender(send: (action: InputAction) => void) {
  let last: InputAction | null = null;
  let at = -Infinity, seq = 0;
  return (action: InputAction, now: number) => {
    const gap = now - at;
    if (gap < MIN_GAP_MS && last && last.l === action.l && last.r === action.r && last.j === action.j) return;
    if (last && !changed(last, action) && gap < KEEPALIVE_MS) return;
    send({...action,seq:++seq});
    last = action;
    at = now;
  };
}
