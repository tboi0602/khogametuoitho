import { it, expect } from "vitest";
import { InputDelay } from "./input-delay";

it("measures from the first press until the engine advances past its confirmed frame",()=>{
  const d = new InputDelay();
  d.send(32,10);
  d.send(32|1024,42);
  d.confirm(11,1024,60);
  expect(d.consumed(12,70)).toBeUndefined();
  d.confirm(12,32|2048,90);
  expect(d.consumed(12,110)).toBeUndefined();
  expect(d.consumed(13,140)).toBe(130);
  d.confirm(13,32|3072,150);
  expect(d.consumed(14,170)).toBeUndefined();
});

it("handles chords, frame wrap and interruptions without carrying stale latency",()=>{
  const d = new InputDelay();
  d.send(64,10);
  d.send(96,20);
  d.confirm(65535,96,110);
  expect(d.consumed(0,130)).toBe(120);
  d.send(0,140);
  d.send(32,150);
  d.reset();
  d.confirm(3,32,300);
  expect(d.consumed(4,310)).toBeUndefined();
});
