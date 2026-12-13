import { expect, it } from "vitest";
import { tankMazeRules } from "../logic/rules";
import { createMazeCodec } from "./maze-codec";

it("rebuilds the exact map across roster and seed changes and reuses it within a round", () => {
  const codec = createMazeCodec();
  for (const count of [2, 3, 4, 8, 10]) {
    for (const seed of [0, 42, 9211, 4294967296]) {
      const players = Array.from({ length: count }, (_, seat) => ({ id: String(seat), name: "P", seat }));
      const state = tankMazeRules.create({ matchId: "map", players, random: Math.random, settings: { seed, roundSeconds: 60 } });
      const view = tankMazeRules.getPlayerView(state, "0");
      const packet = JSON.stringify(codec.encode(view));
      expect(packet.length).toBeLessThan(JSON.stringify(view).length);
      const first = codec.decode(JSON.parse(packet));
      expect(first).toEqual(JSON.parse(JSON.stringify(view)));
      expect(codec.decode(JSON.parse(packet))?.maze).toBe(first?.maze);
    }
  }
  expect(codec.decode({seed: 123, spawnCount: 2000})).toBeNull();
});
