import { expect, it } from "vitest";
import { FightClock } from "./server-clock";
import { FrameWindow } from "./frame-window";

// Accelerated protocol test. No browser, physics or wall-clock waits.
it("delivers two hours of ticks across counter wraps and asymmetric delivery bursts", () => {
  const clock = new FightClock();
  const clients = [0,1].map(() => ({
    stream: new FrameWindow(), received: 0, consumed: 0,
    pending: [] as Array<{due: number; frame: number; word: number}>,
    digest: 0,
  }));
  const total = 2 * 60 * 60 * 30;
  let emitted = 0;
  let pauses = 0;
  for (let step=0; step<total+15000; step++) {
    const now = step*1000/30;
    for (const [side,c] of clients.entries()) {
      while (c.pending.length && c.pending[0].due <= step) {
        const {frame,word} = c.pending.shift()!;
        if (!c.stream.push(frame, () => {
          if (frame !== (c.received & 65535)) throw Error("out of order "+frame);
          c.received++;
          c.digest = Math.imul(c.digest ^ word, 16777619);
        })) throw Error("overflow "+frame);
      }
      c.consumed = Math.min(c.received,c.consumed+3);
      c.stream.consumed(c.consumed & 65535);
      const keys = ((step+side*5)%13===0 ? 32 : 0) | ((step%64)<<10);
      if (!clock.input(side,c.consumed & 65535,keys,now,true)) throw Error("bad ack "+step);
    }
    if (emitted===total) {
      if (clients.every(c=>c.consumed===total)) break;
      continue;
    }
    const tick = clock.tick(now);
    if (!tick) { pauses++; continue; }
    emitted++;
    for (const [side,c] of clients.entries()) {
      const delay = (step+side*97)%421===0 ? 26 : 1+step%4;
      c.pending.push({due:step+delay, frame:tick.frame, word:(tick.one<<16)|tick.two});
    }
  }
  expect(pauses).toBeGreaterThan(0);
  expect(clients.map(c=>c.consumed)).toEqual([total,total]);
  expect(clients[0].digest).toBe(clients[1].digest);
});
