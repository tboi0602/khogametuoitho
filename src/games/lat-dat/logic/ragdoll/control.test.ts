import { beforeAll, describe, expect, it } from "vitest";
import { RAPIER, initPhysics, propGroups, worldGroups, type World } from "../physics";
import { qConj, qMul, rotate, v3, wrapAngle, type Q, type V3 } from "../math";
import { createRagdoll, type Ragdoll } from "./body";
import { createPilot, type Pilot } from "./pilot";
import { steer } from "./control";
import { HAND_LOCAL, STAND_HEIGHT } from "./anatomy";
import { handPoint, lowerArm } from "./arms";

beforeAll(() => initPhysics());

const DT = 1 / 60;

function flat(extra?: (world: World) => void) {
  const world = new RAPIER.World(v3(0, -9.81, 0));
  world.timestep = DT;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(30, 0.5, 30).setTranslation(0, -0.5, 0).setCollisionGroups(worldGroups), ground);
  extra?.(world);
  const doll = createRagdoll(world, 0, v3(0, 0, 0), 0, null);
  const pilot = createPilot(0);
  return { world, doll, pilot };
}

function run(world: World, doll: Ragdoll, pilot: Pilot, seconds: number, start = 0) {
  const events: string[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    for (const e of steer(world, doll, pilot, DT, start + i * DT)) if (e) events.push(e);
    world.step();
  }
  return events;
}

const up = (doll: Ragdoll) => rotate(doll.part("chest").rotation(), v3(0, 1, 0)).y;
/** Where a child segment's "down" points in its parent's frame. */
const bend = (doll: Ragdoll, child: "shinL" | "shinR", parent: "thighL" | "thighR") =>
  rotate(qMul(qConj(doll.part(parent).rotation()), doll.part(child).rotation()), v3(0, -1, 0));
const yawOf = (q: Q) => { const f = rotate(q, v3(0, 0, 1)); return Math.atan2(f.x, f.z); };

describe("ragdoll controller", () => {
  it("stays on its feet through sprint turns but buckles under a strong impulse", () => {
    const { world, doll, pilot } = flat();
    try {
      run(world, doll, pilot, 0.5);
      let falls = 0;
      for (let i = 0; i < 480; i++) {
        const yaw = Math.floor(i / 40) * 1.62;
        pilot.input = { ...pilot.input, sprint: true, mz: 1, yaw };
        steer(world, doll, pilot, DT, 0.5 + i * DT);
        world.step();
        if (pilot.recovery.phase === "fallen") falls++;
      }
      expect(falls).toBe(0);
      pilot.input.mz = 0;
      run(world, doll, pilot, 1, 8.5);
      for (const part of doll.bodies) part.applyImpulse(v3(part.mass() * 7, 0, 0), true);
      steer(world, doll, pilot, DT, 9.5);
      expect(pilot.recovery.phase).toBe("fallen");
    } finally {
      world.free();
    }
  });

  it("stands upright on its own for five seconds", () => {
    const { world, doll, pilot } = flat();
    run(world, doll, pilot, 5);
    const p = doll.part("pelvis").translation();
    expect(Math.abs(p.y - STAND_HEIGHT)).toBeLessThan(0.15);
    expect(Math.hypot(p.x, p.z)).toBeLessThan(0.3);
    expect(up(doll)).toBeGreaterThan(0.9);
  });

  it("keeps the knees and ankles apart while standing and waddling", () => {
    const { world, doll, pilot } = flat();
    try {
      run(world, doll, pilot, 1);
      let minGap = Infinity;
      let minRoll = 0, maxRoll = 0;
      for (let i = 0; i < 180; i++) {
        if (i === 30) pilot.input = { ...pilot.input, mz: 1 };
        steer(world, doll, pilot, DT, 1 + i * DT);
        world.step();
        const roll = rotate(doll.part("pelvis").rotation(), v3(0, 1, 0)).x;
        minRoll = Math.min(minRoll, roll);
        maxRoll = Math.max(maxRoll, roll);
        for (const part of ["thigh", "shin"] as const) {
          const separation = doll.part(`${part}L`).translation().x - doll.part(`${part}R`).translation().x;
          minGap = Math.min(minGap, separation);
        }
      }
      expect(minGap).toBeGreaterThan(0.23);
      expect(maxRoll - minRoll).toBeGreaterThan(0.12);
    } finally {
      world.free();
    }
  });

  it.each([2, 5, 9])("stays grounded without spinning through WASD every %i ticks", (ticks) => {
    const { world, doll, pilot } = flat();
    try {
      run(world, doll, pilot, 1);
      const directions = [[0, 1], [-1, 0], [0, -1], [1, 0]];
      let peak = 0, turn = 0, overlap = 0;
      for (let i = 0; i < 360; i++) {
        const [mx, mz] = directions[Math.floor(i / ticks) % 4];
        pilot.input = { ...pilot.input, mx, mz };
        steer(world, doll, pilot, DT, 1 + i * DT);
        world.step();
        peak = Math.max(peak, doll.part("pelvis").translation().y - STAND_HEIGHT);
        turn = Math.max(turn, Math.abs(yawOf(doll.part("chest").rotation())));
        for (const arm of ["upperArmL", "upperArmR", "lowerArmL", "lowerArmR"] as const) {
          for (const torso of ["chest", "pelvis"] as const) {
            const hit = doll.part(arm).collider(0).contactCollider(doll.part(torso).collider(0), 0);
            if (hit) overlap = Math.max(overlap, -hit.distance);
          }
        }
      }
      expect(turn).toBeLessThan(1.4);
      expect(peak).toBeLessThan(0.18);
      expect(overlap).toBeLessThan(0.025);
    } finally {
      world.free();
    }
  });

  it("walks where the camera looks", () => {
    const { world, doll, pilot } = flat();
    run(world, doll, pilot, 1);
    pilot.input = { ...pilot.input, mz: 1, yaw: Math.PI / 2 };
    run(world, doll, pilot, 3, 1);
    const p = doll.part("pelvis").translation();
    expect(p.x).toBeGreaterThan(5);
    expect(Math.abs(p.z)).toBeLessThan(1);
    expect(up(doll)).toBeGreaterThan(0.8);
  });

  it("jumps", () => {
    const { world, doll, pilot } = flat();
    run(world, doll, pilot, 1);
    pilot.input = { ...pilot.input, jump: true };
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      steer(world, doll, pilot, DT, 1 + i * DT);
      world.step();
      peak = Math.max(peak, doll.part("pelvis").translation().y);
    }
    expect(peak).toBeGreaterThan(STAND_HEIGHT + 0.6);
  });

  it("grabs a ledge, climbs onto it and lets go", () => {
    const { world, doll, pilot } = flat((w) => {
      const ledge = w.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      w.createCollider(RAPIER.ColliderDesc.cuboid(4, 0.8, 4).setTranslation(0, 0.8, 4.8).setCollisionGroups(worldGroups), ledge);
    });
    run(world, doll, pilot, 1);
    // Raise both arms, then walk into the wall.
    pilot.input = { ...pilot.input, pitch: 0.2, left: true, right: true };
    const events = run(world, doll, pilot, 0.5, 1);
    pilot.input = { ...pilot.input, mz: 1 };
    events.push(...run(world, doll, pilot, 1.5, 1.5));
    expect(events).toContain("grab");
    expect(pilot.grips.L ?? pilot.grips.R).not.toBeNull();
    // Pull the camera down to haul up, keep walking forward.
    for (let t = 0; t < 3; t += DT) {
      pilot.input = { ...pilot.input, pitch: Math.max(-1.35, 0.2 - t * 1.2) };
      steer(world, doll, pilot, DT, 3 + t);
      world.step();
    }
    pilot.input = { ...pilot.input, left: false, right: false };
    run(world, doll, pilot, 2, 6);
    expect(pilot.grips.L).toBeNull();
    expect(pilot.grips.R).toBeNull();
    const p = doll.part("pelvis").translation();
    expect(p.y).toBeGreaterThan(1.6 + STAND_HEIGHT - 0.3);
  });

  /** A doll high in the air holding a free 22 kg crate (1.2 m, like the level's) in its left hand. */
  function carrying(crateAt: V3) {
    const world = new RAPIER.World(v3(0, -9.81, 0));
    world.timestep = DT;
    const doll = createRagdoll(world, 0, v3(0, 20, 0), 0, null);
    const pilot = createPilot(0);
    const crate = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(crateAt.x, crateAt.y, crateAt.z));
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.6, 0.6, 0.6).setDensity(22 / 1.728).setCollisionGroups(propGroups), crate);
    const hand = handPoint(doll, "L");
    const joint = world.createImpulseJoint(RAPIER.JointData.spherical(v3(...HAND_LOCAL), v3(hand.x - crateAt.x, hand.y - crateAt.y, hand.z - crateAt.z)),
      doll.part(lowerArm("L")), crate, true);
    pilot.grips.L = { joint, body: crate };
    pilot.input = { ...pilot.input, left: true };
    return { world, doll, pilot };
  }

  it("cannot fly by walking while holding a loose crate", () => {
    const { world, doll, pilot } = carrying(v3(0.4, 21.2, 0.9));
    pilot.input = { ...pilot.input, mz: 1 };
    run(world, doll, pilot, 1.5);
    const p = doll.part("pelvis").translation();
    expect(Math.hypot(p.x, p.z)).toBeLessThan(1.5);
  });

  it("does not turn a loose crate into a wall hold when pressing Space", () => {
    const { world, doll, pilot } = carrying(v3(0.4, 21.2, 0.9));
    try {
      pilot.input.jump = true;
      steer(world, doll, pilot, DT, 0);
      expect(pilot.climb).toBeUndefined();
      expect(pilot.lastJump).toBeLessThan(0);
    } finally {
      world.free();
    }
  });

  it("never bends a knee backward while walking", () => {
    const { world, doll, pilot } = flat();
    run(world, doll, pilot, 1);
    pilot.input = { ...pilot.input, mz: 1 };
    let worst = -1;
    for (let i = 0; i < 180; i++) {
      steer(world, doll, pilot, DT, 1 + i * DT);
      world.step();
      // A knee bending the right way swings the shin back (−Z in the thigh's frame).
      worst = Math.max(worst, bend(doll, "shinL", "thighL").z, bend(doll, "shinR", "thighR").z);
    }
    expect(worst).toBeLessThan(0.1);
  });

  it("keeps the head facing within the shoulders when walking toward the camera", () => {
    const { world, doll, pilot } = flat();
    run(world, doll, pilot, 1);
    // Camera looks +Z, the doll walks back toward it (−Z).
    pilot.input = { ...pilot.input, mz: -1, yaw: 0 };
    run(world, doll, pilot, 2, 1);
    const twist = wrapAngle(yawOf(doll.part("head").rotation()) - yawOf(doll.part("chest").rotation()));
    expect(Math.abs(twist)).toBeLessThan(1.2);
  });

  it("lets free arms hang below the shoulders", () => {
    const { world, doll, pilot } = flat();
    pilot.input = { ...pilot.input, mz: 1 };
    run(world, doll, pilot, 2);
    const chest = doll.part("chest").translation();
    for (const side of ["L", "R"] as const) expect(handPoint(doll, side).y).toBeLessThan(chest.y);
  });

  it("keeps reaching arms straight at the elbow when held forward or overhead", () => {
    const { world, doll, pilot } = flat();
    try {
      run(world, doll, pilot, 1);
      for (const pitch of [0, 0.7]) {
        pilot.input = { ...pilot.input, pitch, left: true, right: true };
        run(world, doll, pilot, 0.8, 1);
        for (const side of ["L", "R"] as const) {
          const upperDir = rotate(doll.part(`upperArm${side}`).rotation(), v3(0, -1, 0));
          const lowerDir = rotate(doll.part(`lowerArm${side}`).rotation(), v3(0, -1, 0));
          const alignment = upperDir.x * lowerDir.x + upperDir.y * lowerDir.y + upperDir.z * lowerDir.z;
          // Alignment > 0.96 means elbow bend is under ~16 degrees (visibly straight arm).
          expect(alignment).toBeGreaterThan(0.96);
        }
      }
    } finally {
      world.free();
    }
  });
});
