import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { placeRagdoll } from "../ragdoll/body";
import { stepLamps } from "./museum/uv";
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
      const cop = state.game.fighters.find(f => museum.roles.get(f.person.id)?.role === "police")!;
      placeRagdoll(cop.doll, {x: 0, y: 0, z: 0}, 0);
      Object.assign(cop.pilot.input, {yaw: 0, pitch: -0.16});
      museum.roles.get(cop.person.id)!.uvOn = true;
      for (const z of [3, -3]) museum.prints.push({ x: 0, y: 0, z, color: 3, until: 10 });
      world.step();
      stepLamps(state.game, museum, 1 / 60);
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
        expect(view.museum!.prints.map(p => p.z)).toEqual(view.museum!.self?.role === "police" ? [3] : []);
      }
    }
  } finally {
    world.free();
  }
});
