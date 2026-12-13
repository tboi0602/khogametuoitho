import { expect, it } from "vitest";
import { fightRules, parsePacket } from "./fight-relay";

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
