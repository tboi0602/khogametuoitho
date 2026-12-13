import { expect, it } from "vitest";
import { createFramePacer, fightRules, parsePacket } from "./fight-relay";

it("only accepts input from the guest and reserves sync for the host", () => {
  const state = fightRules.create({ matchId: "test", players: [], settings: "p2", random: Math.random });
  const action = ["FRAME", 8, 0, 1, 0, 32];
  expect(fightRules.parseAction(action)).toEqual(action);
  expect(fightRules.apply(state, "p1", action, 0)).toBe(false);
  expect(fightRules.apply(state, "p2", action, 0)).toBe(true);
  expect(state.incoming).toEqual([action]);
  const delivered: unknown[] = [];
  state.receive = packet => delivered.push(packet);
  fightRules.apply(state, "p2", action, 1);
  expect(delivered).toEqual([action]);
  expect(state.incoming).toEqual([action]);
  expect(parsePacket(["FRAME", 9, 0, 1, 0, 0, 0, 0], false)).toBeNull();
  expect(parsePacket(["FRAME", 8, 0, 1, 0, 256], false)).toBeNull();
  expect(parsePacket(["SYNC", 7, 1, true, false, 90, 60], true)).toBeTruthy();
  expect(parsePacket(["SYNC", 4], false)).toBeNull();
});

it("keeps acknowledgements and key bits intact while adjusting the host window", () => {
  const pace = createFramePacer();
  const input = ["FRAME", 8, 0, 254, 1, 32];
  expect(pace(input, undefined)).toEqual([...input, 4]);
  expect(pace(input, 30)).toEqual([...input, 3]);
  expect(pace(input, 80)).toEqual([...input, 5]);
  expect(pace(input, 60)).toEqual([...input, 5]);
  expect(pace(input, 200)).toEqual([...input, 8]);
  expect(pace(input, 800)).toEqual([...input, 12]);
  expect(pace(input, 0)).toEqual([...input, 2]);
  for (const packet of [["SYNC", 4], ["SELECT", 2], ["FRAME", 9, 0, 1, 0, 0, 0, 0]]) {
    expect(pace(packet, 99)).toBe(packet);
  }
});

it("handles frame wrap and round reset without letting guests dictate the window", () => {
  const pace = createFramePacer();
  for (const frame of [32767, 32768, 65535, 0, 1, 0]) {
    const packet = ["FRAME", 8, frame >> 8, frame & 255, 2, 0];
    expect(pace(packet, 100)).toEqual([...packet, 5]);
    expect(parsePacket([...packet, 12], false)).toBeNull();
  }
});

it("only accepts complete host state packets with the extended timer and fighter data", () => {
  const state = ["FRAME", 10, 0, 30, 1, 2, 88, ...Array(32).fill(0)];
  expect(parsePacket(state, true)).toEqual(state);
  expect(parsePacket(state.slice(0, -1), true)).toBeNull();
  expect(parsePacket(state, false)).toBeNull();
});
