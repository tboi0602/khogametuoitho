// When a guest sends its controls: at once when a key or button changes, at a
// steady rate while only the aim moves, and now and then so the host keeps it.

export type SendGateOptions<Input> = {
  /** A change the host must hear about now: keys and buttons. */
  urgent(previous: Input, next: Input): boolean;
  /** Any change at all, including aim. */
  changed(previous: Input, next: Input): boolean;
  minGap?: number;
  keepAlive?: number;
};

export function createSendGate<Input>({ urgent, changed, minGap = 33, keepAlive = 120 }: SendGateOptions<Input>) {
  let last: Input | undefined;
  let at = -Infinity;
  return (input: Input, now: number): boolean => {
    const gap = now - at;
    if (last !== undefined && !urgent(last, input)) {
      if (gap < minGap) return false;
      if (!changed(last, input) && gap < keepAlive) return false;
    }
    last = input;
    at = now;
    return true;
  };
}
