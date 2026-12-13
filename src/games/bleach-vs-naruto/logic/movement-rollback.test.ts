import { expect, it } from "vitest";
// @ts-expect-error The standalone Ruffle player loads this ES module without a bundler.
import { createMovementRollback } from "../../../../public/games/bleach-vs-naruto/player/movement-rollback.mjs";

function player() {
  const { replay, reset } = createMovementRollback();
  return {
    reset,
    tick: (seq: number, ack: number, keys: number, x = 100, action = 0, enemy = 250) =>
      replay(seq, ack, keys, x, 200, 6, 15, action, false, 0, 1, 100, enemy, 10, 300),
  };
}

it("rewinds to corrected coordinates and replays only unconfirmed direction changes", () => {
  const { tick } = player();
  expect(tick(1, 0, 64)).toEqual([106, 200]);
  expect(tick(2, 0, 64)).toEqual([112, 200]);
  expect(tick(3, 1, 128, 105)).toEqual([105, 200]);
  expect(tick(4, 2, 0, 111)).toEqual([105, 200]);
  expect(tick(5, 5, 0, 104)).toEqual([104, 200]);
});

it("reconciles samples across the six-bit sequence boundary and a new round", () => {
  const { tick, reset } = player();
  tick(63, 62, 64);
  expect(tick(0, 62, 64)).toEqual([112, 200]);
  expect(tick(1, 63, 0)).toEqual([106, 200]);
  reset();
  expect(tick(1, 0, 0)).toEqual([100, 200]);
  expect(tick(34, 1, 64)).toEqual([100, 200]);
});

it("stops on combat input, hit stun and transformations", () => {
  for (const keys of [32, 258, 48, 4, 1]) {
    const { tick } = player();
    expect(tick(1, 0, keys | 64)).toEqual([100, 200]);
    expect(tick(2, 0, 64)).toEqual([100, 200]);
    expect(tick(3, 1, 64, 75, 21)).toEqual([75, 200]);
    expect(tick(4, 1, 64, 75)).toEqual([81, 200]);
  }
});

it("bounds stalls, dashes, jumps, walls and close opponents", () => {
  const { tick, reset } = player();
  for (let i = 1; i <= 16; i++) expect(tick(i, 0, 64)[0]).toBe(100 + Math.min(i, 6) * 6);
  reset();
  expect(tick(1, 0, 8)).toEqual([118, 200]);
  expect(tick(2, 1, 64, 298)).toEqual([300, 200]);
  expect(tick(3, 2, 64, 100, 0, 128)).toEqual([102, 200]);
  tick(4, 3, 16);
  tick(5, 3, 0);
  expect(tick(6, 3, 0)).toEqual([100, 185]);
});

it("does not advance prediction twice for the same unconfirmed sample", () => {
  const { tick } = player();
  expect(tick(1,0,64)).toEqual([106,200]);
  expect(tick(1,0,64)).toEqual([106,200]);
});
