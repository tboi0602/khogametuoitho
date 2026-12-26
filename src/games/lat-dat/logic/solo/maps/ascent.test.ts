import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../../physics";
import { v3 } from "../../math";
import { createRagdoll } from "../../ragdoll/body";
import { createPilot } from "../../ragdoll/pilot";
import { steer } from "../../ragdoll/control";
import { arenaFor, buildArena } from "../build-arena";

beforeAll(() => initPhysics());

it("crosses all four abyss gaps and pulls up all five steep mountain cliffs to reach the summit", () => {
  const a = arenaFor("floating-construction", 2);
  const world = buildArena(a);
  try {
    const start = a.ascents[1].entry[2];
    const doll = createRagdoll(world, 0, v3(0, 0.05, start - 2.8), 0, {});
    const pilot = createPilot(0),
      input = pilot.input;
    const pos = () => doll.part("pelvis").translation();
    let tick = 0;
    function step(n = 1) {
      for (let i = 0; i < n; i++) {
        steer(world, doll, pilot, 1 / 60, tick++ / 60);
        world.step();
      }
    }
    function walkTo(z: number) {
      input.mz = 1;
      for (let i = 0; i < 240 && pos().z < start + z; i++) {
        // Steer gently back toward the centerline well before stopping so facing straightens to 0.
        input.yaw =
          Math.abs(pos().x) > 0.2 && pos().z < start + z - 0.5 ? Math.max(-0.25, Math.min(0.25, -pos().x * 0.35)) : 0;
        step();
      }
      input.yaw = 0;
      expect(pos().z - start).toBeGreaterThanOrEqual(z);
    }
    function jump(z: number, fast = false) {
      input.sprint = fast;
      walkTo(z - (fast ? 0.65 : 0.85));
      input.jump = true;
      step(4);
      input.jump = false;
      step(fast ? 34 : 38);
      input.sprint = false;
      input.mz = 0;
      step(24);
      expect(pilot.grounded).toBe(true);
    }
    function pull(z: number, h: number) {
      walkTo(z - 1.62);
      input.mz = 0;
      step(75);
      input.left = input.right = true;
      input.pitch = 0.25;
      step(30);
      input.mz = 1;
      step(90);
      expect(pilot.grips.L ?? pilot.grips.R).not.toBeNull();
      for (let i = 0; i < 220 && pos().z < start + z + 0.55; i++) {
        input.pitch = Math.max(-1.35, 0.25 - i / 50);
        step();
      }
      input.left = input.right = false;
      input.pitch = 0;
      step(30);
      expect(pos().y).toBeGreaterThan(h + 0.4);
    }
    // Trace cumulative forward edges along straight construction ascent (bend = 0):
    // 0 -> gap 1.3 + 3.2 = 4.5 -> first(3.1) = 7.6 -> rest(4.6) = 12.2
    // -> gap 1.35 + 3.8 = 17.35 -> gap 1.3 + 3.3 = 21.95
    // -> high(3.2) = 25.15 -> mid(3.2) = 28.35 -> crown(3.5) = 31.85
    // -> gap 1.45 + 4.6 = peak centered at 35.6!
    step(60);
    jump(0);
    pull(4.5, 1.6);
    pull(7.6, 3.2);
    jump(12.2, true);
    jump(17.35);
    pull(21.95, 4.8);
    pull(25.15, 6.4);
    pull(28.35, 8.0);
    jump(31.85, true);
    const peak = a.drops.find((d) => d.tier === "rare" && d.at[2] > start)!;
    expect(pos().y).toBeGreaterThan(peak.at[1] + 0.4);
    expect(Math.hypot(pos().x - peak.at[0], pos().z - peak.at[2])).toBeLessThan(2.5);
  } finally {
    world.free();
  }
});
