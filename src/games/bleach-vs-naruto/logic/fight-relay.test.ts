import { expect, it } from "vitest";
import { createFramePacer, fightRules, parsePacket, selectionGuard } from "./fight-relay";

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

it.each([true, false])("requires independent player picks, host first = %s", hostFirst => {
  const allow = selectionGuard();
  const next = ["SELECT", 2];
  const start = ["SELECT", 3, "a", null, null, "c", "b", null, null, "d", "arena"];
  for (let round = 0; round < 2; round++) {
    expect(allow(start, true)).toBe(false);
    for (const stage of [0, 1]) {
      for (const host of [hostFirst, !hostFirst]) {
        const pick = ["SELECT", 1, stage ? [host ? "c" : "d"] : [host ? "a" : "b", null, null]];
        expect(allow(["CURSOR", stage, 0, 0], host)).toBe(true);
        expect(allow(pick, host)).toBe(true);
        expect(allow(pick, host)).toBe(false);
        expect(allow(["CURSOR", stage, 45, 45], host)).toBe(false);
        if (host === hostFirst) expect(allow(next, true)).toBe(false);
      }
      expect(allow(next, false)).toBe(false);
      expect(allow(next, true)).toBe(true);
    }
    expect(allow(start, false)).toBe(false);
    for (const index of [2, 5, 6, 9]) {
      const changed = [...start];
      changed[index] = "substitute";
      expect(allow(changed, true)).toBe(false);
    }
    expect(allow(start, true)).toBe(true);
  }
});

it("accepts only bounded cursor coordinates without a player override", () => {
  expect(parsePacket(["CURSOR", 0, 321, 157], false)).toBeTruthy();
  for (const packet of [["CURSOR", 0, 321, 157, 1], ["CURSOR", 1, -1, 200], ["CURSOR", 2, 0, 0],
    ["CURSOR", 0, 500, 601], ["SELECT", 2], ["SELECT", 3, "a", null, null, "c", "b", null, null, "d", "arena"]]) {
    expect(parsePacket(packet, false)).toBeNull();
  }
});
