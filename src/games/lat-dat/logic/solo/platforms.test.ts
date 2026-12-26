import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { placeRagdoll } from "../ragdoll/body";
import { v3 } from "../math";
import { soloRules } from "./rules";
import { soloView } from "./snapshot";
import { readBody } from "../snapshot";

beforeAll(() => initPhysics());
it.each([
  ["sky-ruins", 5.2, -2.3, 3],
  ["floating-construction", 14.65, 0.8, 2.5],
] as const)("can walk up the steps of %s", (map, x, z, h) => {
  const s = soloRules.create({
    settings: { mode: "solo", target: 3, maxHp: 100, map },
    matchId: "stairs",
    random: () => 0,
    players: [
      { id: "p", name: "An", seat: 0 },
      { id: "g", name: "Bình", seat: 1 },
    ],
  });
  const r = s.game;
  try {
    r.phase = "fight";
    const f = r.fighters[0];
    placeRagdoll(f.doll, v3(x * 3, 0.05, z * 3), 0);
    f.pilot.input.yaw = f.pilot.facing = 0;
    f.pilot.input.mz = 1;
    for (let i = 0; i < 440; i++) soloRules.step(s, 1 / 60, i);
    expect(f.doll.part("pelvis").translation().y).toBeGreaterThan(h + 0.4);
  } finally {
    r.world.free();
  }
});
it.each([2, 6, 10].flatMap((count) => [true, false].map((outbound) => ({ count, outbound }))))(
  "lands across the gap with $count players, outbound=$outbound",
  ({ count, outbound }) => {
    const s = soloRules.create({
      settings: { mode: "solo", target: 3, maxHp: 100, map: "sky-archipelago" },
      matchId: "bridge",
      random: () => 0,
      players: Array.from({ length: count }, (_, seat) => ({ id: "p" + seat, name: "An", seat })),
    });
    const r = s.game;
    try {
      r.phase = "fight";
      const f = r.fighters[0];
      const factor = 3 + (count - 2) / 8;
      const x = (outbound ? 3.1 : -3.1) * factor;
      placeRagdoll(f.doll, v3(x, 0.13, (outbound ? 7 : 15) * factor), 0);
      let landed = false;
      for (let i = 0; i < 210; i++) {
        soloRules.step(s, 1 / 60, i);
        if (f.out) break;
        const z = f.doll.part("pelvis").translation().z / factor;
        if (f.pilot.grounded && (outbound ? z > 14 : Math.abs(z) < 8)) landed = true;
      }
      expect(landed).toBe(true);
      expect(r.bridges).toHaveLength(4);
      const p = readBody(soloView(s).bridges, 0);
      expect(p.x).toBeCloseTo(r.bridges[0].body.translation().x, 1);
      expect(p.qz).not.toBe(0);
      expect(f.out).toBeNull();
      const z = f.doll.part("pelvis").translation().z / factor;
      expect(outbound ? z > 14 && z < 24 : Math.abs(z) < 8).toBe(true);
      expect(f.pilot.grounded).toBe(true);
    } finally {
      r.world.free();
    }
  },
);
