import { STREAM_WINDOW } from "./frame-window";

// Measure actual button transitions. The six prediction bits wrap quickly
// and may be shared by a keydown and a movie sample with different keys.
export class InputDelay {
  private sent = 0;
  private confirmed = 0;
  private waiting: Array<{ bits:number; at:number }> = [];
  private applied: Array<{ frame:number; at:number }> = [];

  reset() {
    this.sent = this.confirmed = 0;
    this.waiting.length = this.applied.length = 0;
  }

  send(keys:number, now:number) {
    const bits = keys & ~this.sent & 1023;
    this.sent = keys;
    if (!bits) return;
    if (this.waiting.length >= STREAM_WINDOW) this.waiting.shift();
    this.waiting.push({bits,at:now});
  }

  confirm(frame:number, keys:number, now:number) {
    let bits = keys & ~this.confirmed & 1023;
    this.confirmed = keys;
    if (!bits) return;
    for (const entry of this.waiting) {
      if (now-entry.at > 2000) entry.bits = 0;
      const matched = entry.bits & bits;
      if (!matched) continue;
      entry.bits &= ~matched;
      bits &= ~matched;
      if (this.applied.length >= STREAM_WINDOW) this.applied.shift();
      this.applied.push({frame,at:entry.at});
      if (!bits) break;
    }
    this.waiting = this.waiting.filter(item=>item.bits);
  }

  consumed(next:number, now:number) {
    let delay: number | undefined;
    while (this.applied.length) {
      const entry = this.applied[0];
      const distance = (next-entry.frame)&65535;
      if (!distance || distance > STREAM_WINDOW) break;
      this.applied.shift();
      delay = Math.max(delay ?? 0, now-entry.at);
    }
    return delay;
  }
}
