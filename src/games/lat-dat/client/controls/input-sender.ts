import { createSendGate } from "../../../../core/netcode/send-gate";
import type { InputAction } from "../../logic/actions";

/** Guest side: forward keys and buttons at once, throttle looking around. */
export function inputSender(send: (action: InputAction) => void) {
  const due = createSendGate<InputAction>({
    urgent: (a, b) => a.mx !== b.mx || a.mz !== b.mz || a.l !== b.l || a.r !== b.r || a.j !== b.j || a.s !== b.s || a.c !== b.c,
    changed: (a, b) => Math.abs(a.yaw - b.yaw) > 0.01 || Math.abs(a.pitch - b.pitch) > 0.01,
  });
  let seq = 0;
  return (action: InputAction, now: number) => {
    if (due(action, now)) send({ ...action, seq: ++seq });
  };
}
