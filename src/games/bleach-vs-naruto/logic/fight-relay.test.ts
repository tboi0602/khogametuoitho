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

it("limits the host lead to five frames without changing input bits or other packets", () => {
  const pace = createFramePacer();
  const input = ["FRAME", 8, 0, 254, 128, 64];
  expect(pace(input, 3)).toBe(input);
  expect(pace(input, 30)).toEqual(["FRAME", 8, 1, 0, 128, 64]);
  expect(pace(input, 80)).toEqual(["FRAME", 8, 1, 3, 128, 64]);
  expect(pace(input, 60)).toEqual(["FRAME", 8, 1, 3, 128, 64]);
  expect(pace(["FRAME", 8, 1, 0, 0, 0], 45)).toEqual(["FRAME", 8, 1, 3, 0, 0]);
  expect(pace(["FRAME", 8, 1, 4, 0, 0], 45)).toEqual(["FRAME", 8, 1, 6, 0, 0]);
  for (const packet of [["SYNC", 4], ["SELECT", 2], ["FRAME", 9, 0, 1, 0, 0, 0, 0],
    ["FRAME", 8, 127, 255, 0, 0]]) expect(pace(packet, 99)).toBe(packet);
  expect(pace(["FRAME", 8, 0, 0, 0, 0], undefined)).toEqual(["FRAME", 8, 0, 0, 0, 0]);
});

it("keeps the host pacing limit bounded over variable RTT and round resets", () => {
  const pace = createFramePacer();
  for (const rtt of [80, 90, 100, 250, 20]) {
    let last = 0;
    for (let frame = 0; frame < 1200; frame += 2) {
      const packet = pace(["FRAME", 8, frame >> 8, frame & 255, 0, 32], frame % 20 ? rtt : 40);
      const limit = Number(packet[2]) * 256 + Number(packet[3]);
      if (limit < last || limit < frame || limit > frame + 5) throw Error("invalid frame limit");
      last = limit;
    }
  }
});
