import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { soloRules } from "./rules";
import { sharedPoses, soloView } from "./snapshot";

beforeAll(() => initPhysics());

it.each(["mango-orchard", "museum-heist"] as const)("reuses poses without leaking private %s information", (map) => {
  const players = Array.from({ length: 10 }, (_, seat) => ({ id: "p" + seat, name: "Player " + seat, seat }));
  const state = soloRules.create({
    players, random: () => 0.5, matchId: "poses",
    settings: { mode: "solo", map, maxHp: 500, target: 3 },
  });
  const { orchard, museum, world } = state.game;
  try {
    if (orchard) {
      const bag = orchard.bags.get("p0")!;
      bag.hidden = true;
      bag.hands[0] = 1;
    }
    if (museum) {
      for (const role of museum.roles.values()) role.uvOn = role.role === "police";
      museum.prints.push({ x: 1, y: 0, z: 2, color: 3, until: 10 });
    }
    const batch = sharedPoses(state);
    if (museum) expect(batch.npcs!.every((n) => n.b.every(Number.isFinite))).toBe(true);
    for (const { id } of players) {
      const view = soloView(state, id, batch);
      expect(view).toEqual(soloView(state, id));
      expect(view.fighters[1].b).toBe(batch.fighters[1]);
      if (orchard && id !== "p0") {
        expect(view.fighters[0].b).toEqual([]);
        expect(view.fighters[0].fruit).toBeUndefined();
      }
      if (museum) {
        expect(view.museum!.npcs).toBe(batch.npcs);
        expect(view.museum!.prints).toHaveLength(view.museum!.self?.role === "police" ? 1 : 0);
      }
    }
  } finally {
    world.free();
  }
});
