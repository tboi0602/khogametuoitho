import { parts, fits } from "./doll";
import { it, expect } from "vitest";
import { movePlayer, spawnMotion } from "./movement";
import { origin, target } from "./sight";

const idle = { dx: 0, dz: 0, run: false, jump: false, crouch: false, ttl: 1 };
function spawn() {
  return { ...spawnMotion(), pose: 0, turn: 0, x: 0, z: -4.76, caught: false };
}
it("clings to a wall, holds height, descends and detaches", () => {
  const p = spawn();
  const eye = { ...spawnMotion(), x: 0, z: 0 };
  function frames(n: number, keys: Partial<typeof idle>) {
    for (let i = 0; i < n; i++)
      movePlayer(p, { ...idle, ...keys }, [p], eye, 1 / 60);
  }
  frames(40, { dz: -1, jump: true });
  expect(p.climbing).toBe(true);
  const height = p.y;
  expect(height).toBeGreaterThan(0.8);
  frames(15, {});
  expect(p.y).toBe(height);
  frames(12, { crouch: true });
  expect(p.y).toBeLessThan(height);
  frames(75, { run: true });
  expect(p.climbing).toBe(false);
  expect(p.y).toBe(0);
});
it("allows a seeker to jump, crouch and sprint in free space", () => {
  const p = { ...spawnMotion(), x: 0, z: 0, yaw: 0, pitch: 0 };
  movePlayer(p, { ...idle, jump: true }, [], p, 1 / 60);
  expect(p.y).toBeGreaterThan(0);
  for (let i = 0; i < 70; i++) movePlayer(p, undefined, [], p, 1 / 60);
  movePlayer(p, { ...idle, crouch: true }, [], p, 1 / 60);
  expect(origin(p).y).toBeCloseTo(0.65);
  movePlayer(p, { ...idle, run: true, dz: -1 }, [], p, 1 / 60);
  expect(p.z).toBeLessThan(-0.07);
  expect(p.climbing).toBe(false);
});
it("checks hits at the over-shoulder crosshair and through gaps between limbs", () => {
  const eye = { x: 0, z: 0, yaw: 0, pitch: 0, third: true };
  const p = { ...spawn(), x: origin(eye).x, y: origin(eye).y - 0.648, z: -2 };
  expect(target(eye, [p])).toBe(p);
  p.y = origin(eye).y - 0.288;
  p.x += 0.0936;
  expect(target(eye, [p])).toBeUndefined();
});

it("lets a seeker grip and descend from a wall", () => {
  const p = { ...spawnMotion(), x: 0, z: -4.7, yaw: 0 };
  for (let i = 0; i < 40; i++)
    movePlayer(p, { ...idle, dz: -1, jump: true }, [], p, 1 / 60);
  expect(p.climbing).toBe(true);
  const y = p.y;
  movePlayer(p, { ...idle, crouch: true }, [], p, 1 / 60);
  expect(p.y).toBeLessThan(y);
  movePlayer(p, { ...idle, run: true }, [], p, 1 / 60);
  expect(p.climbing).toBe(false);
});
it("allows crawling under a reading table but blocks standing until clear", () => {
  const p = { ...spawnMotion(), x: 10, z: 0.78, yaw: 0, pitch: 0 };
  for (let i = 0; i < 75; i++)
    movePlayer(p, { ...idle, prone: true, dz: 1 }, [], p, 1 / 60);
  expect(p.z).toBeGreaterThan(1.85);
  movePlayer(p, idle, [], p, 1 / 60);
  expect(p.prone).toBe(true);
  expect(origin(p).y).toBeCloseTo(0.18);
  for (let i = 0; i < 80; i++) movePlayer(p, { ...idle, dz: 1 }, [], p, 1 / 60);
  expect(p.prone).toBe(false);
});
it.each([-3, 3])("connects both passages to the reading room at z=%i", (z) => {
  const p = { ...spawnMotion(), x: 6, z, yaw: 0 };
  for (let i = 0; i < 45; i++) movePlayer(p, { ...idle, dx: 1 }, [], p, 1 / 60);
  expect(p.x).toBeGreaterThan(8);
});

it.each([false, true])(
  "moves flush to a wall without clipping at sprint=%s",
  (run) => {
    const p = spawn();
    const eye = { ...spawnMotion(), x: 0, z: 0 };
    for (let i = 0; i < 12; i++)
      movePlayer(p, { ...idle, dz: -1, run }, [p], eye, 1 / 60);
    const gap = Math.min(...parts(p).map((b) => b.z - b.d / 2 + 5));
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(0.001);
    expect(fits(p, [])).toBe(true);
  },
);
it("takes up slack after a change of grip and releases when backing away", () => {
  const p = {
    ...spawn(),
    z: -4.87,
    y: 1,
    ground: false,
    climbing: true,
    gripZ: -0.1,
  };
  const eye = { ...spawnMotion(), x: 0, z: 0 };
  movePlayer(p, { ...idle }, [p], eye, 1 / 60);
  expect(p.z).toBeLessThan(-4.93);
  expect(fits(p, [])).toBe(true);
  movePlayer(p, { ...idle, dz: 1 }, [p], eye, 1 / 60);
  expect(p.climbing).toBe(false);
  expect(p.z).toBeGreaterThan(-4.9);
});
