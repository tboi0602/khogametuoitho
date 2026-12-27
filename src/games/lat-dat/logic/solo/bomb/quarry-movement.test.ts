import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../../physics";
import { v3 } from "../../math";
import { placeRagdoll } from "../../ragdoll/body";
import { soloRules } from "../rules";

beforeAll(() => initPhysics());

function trial(x: number, z: number, yaw: number) {
  const state = soloRules.create({
    players: [
      { id: "runner", name: "An", seat: 0 },
      { id: "other", name: "Bắp", seat: 1 },
    ],
    matchId: "quarry",
    random: () => 0.72,
    settings: {
      mode: "solo",
      map: "bomb-tag",
      maxHp: 200,
      target: 3,
      bomb: { count: 1, size: "medium", duration: 15 },
    },
  });
  const r = state.game;
  r.phase = "fight";
  const f = r.fighters[0],
    input = f.pilot.input;
  placeRagdoll(f.doll, v3(x, 0.04, z), yaw);
  input.yaw = f.pilot.facing = yaw;
  const pos = () => f.doll.part("pelvis").translation();
  let tick = 0;
  const step = (n: number) => {
    for (let i = 0; i < n; i++) soloRules.step(state, 1 / 60, tick++);
  };
  step(12);
  return { r, f, pos, input, step };
}

it.each([
  [6.4, 3, Math.PI, false],
  [-6.4, -3, 0, true],
  [9.9, 0, -Math.PI / 2, false],
  [4, 0, Math.PI / 2, true],
  [13.65, 0, -Math.PI / 2, true],
] as const)("launches on foot from x=%s z=%s without pressing jump", (x, z, yaw, sprint) => {
  const { r, f, pos, input, step } = trial(x, z, yaw);
  try {
    input.mz = 1;
    input.sprint = sprint;
    for (let i = 0; i < 100 && f.pilot.lastJump < 0; i++) step(1);
    expect(f.pilot.lastJump).toBeGreaterThan(0);
    step(40);
    expect(pos().y).toBeGreaterThan(Math.abs(x) > 12 ? 2 : 3.8);
    expect(Math.abs(pos().x)).toBeLessThan(Math.abs(x));
  } finally {
    r.world.free();
  }
});

it.each([-1, 1])("reaches the ridge with four jumps from side %s", (side) => {
  const { r, f, pos, input, step } = trial(side * 10.65, 12.94, (-side * Math.PI) / 2);
  try {
    for (const edge of [9.91, 8.05, 6.16, 4.48]) {
      input.mz = 1;
      for (let i = 0; i < 70 && Math.abs(pos().x) > edge; i++) step(1);
      input.jump = true;
      step(3);
      input.jump = false;
      step(22);
      input.mz = 0;
      step(29);
    }
    expect(f.pilot.grounded).toBe(true);
    expect(pos().y).toBeGreaterThan(3.8);
    expect(Math.abs(pos().x)).toBeLessThan(3.9);
  } finally {
    r.world.free();
  }
});

it("can run through the lower passage without jumping", () => {
  const { r, pos, input, step } = trial(0, 10.34, 0);
  try {
    input.mz = 1;
    step(150);
    expect(pos().z).toBeGreaterThan(16);
    expect(pos().y).toBeLessThan(1);
  } finally {
    r.world.free();
  }
});

it("brings a stationary runner back in when the moving wall crosses a rock shelf", () => {
  const { r, pos, step } = trial(5.4, 15.6, Math.PI);
  try {
    r.bombTag!.targetHalf = 8.5;
    step(420);
    expect(Math.abs(pos().z)).toBeLessThan(8.5);
    expect(pos().y).toBeGreaterThan(0.4);
  } finally {
    r.world.free();
  }
});
