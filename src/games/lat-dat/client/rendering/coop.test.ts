import { beforeAll, expect, it } from "vitest";
import { v3 } from "../../logic/math";
import { initPhysics, propGroups, RAPIER, worldGroups } from "../../logic/physics";
import { createRagdoll } from "../../logic/ragdoll/body";
import { steer } from "../../logic/ragdoll/control";
import { createPilot } from "../../logic/ragdoll/pilot";
import { handPoint } from "../../logic/ragdoll/arms";
import { packBodies, readBody } from "../../logic/snapshot";
import { soloBuffer } from "./solo-interpolation";

beforeAll(() => initPhysics());

it.each(["pull", "carry", "climb"])("two dolls can %s without losing the grip or crossing each other", (mode) => {
  const world = new RAPIER.World(v3(0, -9.81, 0));
  const dt = 1 / 60;
  world.timestep = dt;
  world.maxCcdSubsteps = 3;
  try {
    const floor = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.cuboid(30, 0.5, 30).setTranslation(0, -0.5, 0).setCollisionGroups(worldGroups), floor);
    const box = mode === "carry" ? world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.6, 0)) : null;
    if (box) world.createCollider(RAPIER.ColliderDesc.cuboid(0.6, 0.6, 0.6).setMass(22).setCollisionGroups(propGroups), box);
    if (mode === "climb") world.createCollider(RAPIER.ColliderDesc.cuboid(4, 0.8, 4).setTranslation(0, 0.8, 4.8).setCollisionGroups(worldGroups), floor);
    const team = [0, 1].map(seat => {
      const yaw = mode === "climb" ? 0 : seat * Math.PI;
      const start = mode === "climb" ? v3(seat ? -0.68 : 0.68) : v3(0, 0, (seat ? 1 : -1) * (box ? 1.42 : 0.57));
      return { doll: createRagdoll(world, seat, start, yaw, null), pilot: createPilot(yaw) };
    });
    let held = 0, penetration = 0, height = 0;
    let handGap = 0;
    const guest = soloBuffer();
    let last: ReturnType<typeof readBody> | undefined;
    let jump = 0;
    for (let i = 0; i < 420; i++) {
      team.forEach(({ doll, pilot }, seat) => {
        const input = pilot.input;
        if (mode === "climb") {
          if (i === 60) Object.assign(input, { pitch: 0.2, left: true, right: true });
          if (i === 90) input.mz = 1;
          if (i >= 180) input.pitch = Math.max(-1.35, 0.2 - (i - 180) / 60 * 1.2);
          if (i === 361) input.left = input.right = false;
        } else if (i >= 60) {
          input.left = input.right = i < 350;
          input.pitch = box ? (i < 110 ? -0.24 : 0.48) : -0.17;
          input.mz = i < 105 ? 0.7 : box ? 0.16 : i < 205 ? -0.8 : 0.8;
          input.mx = i > 130 ? Math.sin(i * 0.04) * (seat ? -1 : 1) * 0.8 : 0;
          input.yaw = seat * Math.PI + (i > 125 ? 0.45 * Math.sin(i * 0.044) : 0);
        }
        steer(world, doll, pilot, dt, i * dt);
      });
      world.step();
      const together = team.every(({ pilot }, seat) => Object.values(pilot.grips).some(g =>
        g && (mode === "pull" ? team[1 - seat].doll.bodies.includes(g.body) : g.body === (box ?? floor))));
      if (together) {
        held++;
        if (box) height = Math.max(height, box.translation().y);
        if (i === 170 && mode !== "climb") {
          for (const { doll, pilot } of team) {
            for (const side of ["L", "R"] as const) {
              const grip = pilot.grips[side];
              expect(grip).toBeTruthy();
              const point = handPoint(doll, side);
              const hit = grip!.body.collider(0).projectPoint(point, false)!;
              expect(hit.isInside).toBe(false);
              handGap = Math.max(handGap, Math.hypot(point.x - hit.point.x, point.y - hit.point.y, point.z - hit.point.z));
            }
          }
        }
      }
      for (const a of team[0].doll.bodies) for (const b of team[1].doll.bodies) {
        const hit = a.collider(0).contactCollider(b.collider(0), 0);
        if (hit) penetration = Math.max(penetration, -hit.distance);
      }
      if (i % 3 === 0) {
        const fighters = team.map(({ doll }, j) => ({
          id: String(j), b: packBodies(doll.bodies), out: null, hp: 100,
          yaw: 0, ack: i, stunned: false, left: undefined, right: undefined, next: undefined,
        }));
        const now = i * dt * 1000;
        guest.push({
          map: "sky-ruins", revision: 4, tick: i, round: 1, number: 1, phase: "fight",
          winner: "", remaining: 0, seconds: i * dt, scores: [], maxHp: 100, target: 3, racks: [], sealed: [], hits: [],
          fighters, weapons: [], bridges: [],
        }, now, now);
      }
      const current = readBody(guest.sample(i * dt * 1000)!.fighters[1].b, 0);
      if (last) jump = Math.max(jump, Math.hypot(current.x - last.x, current.y - last.y, current.z - last.z));
      last = current;
    }
    expect(held).toBeGreaterThan(100);
    expect(handGap).toBeLessThan(0.05);
    expect(penetration).toBeLessThan(0.02);
    expect(jump).toBeLessThan(0.3);
    if (box) expect(height).toBeGreaterThan(1.1);
    if (mode === "climb") for (const { doll } of team) expect(doll.part("pelvis").translation().y).toBeGreaterThan(2.1);
  } finally {
    world.free();
  }
});
