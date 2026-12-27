import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics, RAPIER, worldGroups, type World } from "../physics";
import { v3 } from "../math";
import { handPoint } from "./arms";
import { createRagdoll } from "./body";
import { steer } from "./control";
import { createPilot } from "./pilot";

beforeAll(() => initPhysics());
let world: World;
afterEach(() => world.free());

// Walk up to real geometry and use only the input buttons from then on.
function wall(height = 12, both = true, pitch = 0.2) {
  world = new RAPIER.World(v3(0, -9.81, 0));
  world.timestep = 1 / 60;
  const terrain = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const floor = RAPIER.ColliderDesc.cuboid(30, 0.5, 30).setTranslation(0, -0.5, 0);
  const face = RAPIER.ColliderDesc.cuboid(4, height / 2, 3).setTranslation(0, height / 2, 4.65);
  for (const shape of [floor, face]) world.createCollider(shape.setCollisionGroups(worldGroups), terrain);
  const doll = createRagdoll(world, 0, v3(0, 0.05, 0), 0, null);
  const pilot = createPilot(0);
  const input = pilot.input;
  const hand = () => handPoint(doll, "L").y;
  const hips = () => doll.part("pelvis").translation();
  let frame = 0;
  function tick(n: number) {
    for (let i = 0; i < n; i++) {
      steer(world, doll, pilot, 1 / 60, frame++ / 60);
      world.step();
    }
  }
  function pull(delay: number, gap: number) {
    input.jump = true;
    tick(3);
    input.jump = false;
    tick(delay - 3);
    input.left = input.right = false;
    tick(gap);
    input.left = true;
    input.right = both;
    tick(32);
  }
  tick(40);
  Object.assign(input, { pitch, left: true, right: both });
  tick(45);
  input.mz = 1;
  tick(65);
  expect(pilot.grips.L).toBeTruthy();
  return { input, pilot, hand, hips, tick, pull };
}

it.each([true, false])("chains pulls with a stationary camera and two hands = %s", both => {
  const { input, pilot, hand, pull } = wall(12, both);
  input.mz = 0;
  for (const delay of [6, 15, 24]) {
    const start = hand();
    pull(delay, delay === 6 ? 1 : 5);
    expect(pilot.grips.L).toBeTruthy();
    expect(hand() - start).toBeGreaterThan(both ? 0.39 : 0.19);
    expect(hand() - start).toBeLessThan(both ? 0.65 : 0.4);
    expect(input.pitch).toBe(0.2);
  }
});

it("does not repeat a pull while holding Space or propel a late release", () => {
  const { input, pilot, hand, tick } = wall();
  const height = hand();
  input.jump = true;
  tick(80);
  expect(pilot.climb).toBeUndefined();
  expect(hand()).toBeCloseTo(height, 1);
  input.left = input.right = false;
  tick(1);
  expect(pilot.climb).toBeUndefined();
  expect(pilot.grips.L || pilot.grips.R).toBeNull();
});

it("climbs a high wall then transfers to the top with W and Space, without releasing the mouse", () => {
  const { input, pilot, tick, pull, hips } = wall(3.4);
  for (let i = 0; i < 3; i++) pull(15, 5);
  input.jump = true;
  tick(3);
  input.jump = false;
  tick(85);
  expect(pilot.grips.L || pilot.grips.R).toBeNull();
  expect(pilot.grounded).toBe(true);
  expect(hips().z).toBeGreaterThan(1.95);
  expect(hips().y).toBeGreaterThan(3.8);
  expect(input.pitch).toBe(0.2);
});
