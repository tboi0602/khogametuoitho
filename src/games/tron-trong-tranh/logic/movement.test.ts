import { parts, fits } from "./doll";
import { it, expect } from "vitest";
import { movePlayer, spawnMotion, canStand } from "./movement";
import { maps } from "./maps/catalog";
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
it("allows crawling under the dining table but blocks standing until clear", () => {
  // Mansion dining table: top at 0.72-0.78 m, spanning z -12..-7 at x 11.5.
  const p = { ...spawnMotion(), x: 11.5, z: -6.2, yaw: 0, pitch: 0 };
  for (let i = 0; i < 75; i++)
    movePlayer(p, { ...idle, prone: true, dz: -1 }, [], p, 1 / 60);
  expect(p.z).toBeLessThan(-7.3);
  movePlayer(p, idle, [], p, 1 / 60);
  expect(p.prone).toBe(true);
  expect(origin(p).y).toBeCloseTo(0.18);
  for (let i = 0; i < 120; i++) movePlayer(p, { ...idle, dz: 1 }, [], p, 1 / 60);
  expect(p.prone).toBe(false);
});
it.each([-1, 1])("walks from the mansion foyer into the wing on side %i", (side) => {
  const p = { ...spawnMotion(), x: side * 6, z: -2.5, yaw: 0 };
  for (let i = 0; i < 45; i++) movePlayer(p, { ...idle, dx: side }, [], p, 1 / 60);
  expect(p.x * side).toBeGreaterThan(8);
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
it("random walks never end inside solids", () => {
  const bad: string[] = [];
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const { value } of maps) {
    for (let k = 0; k < 2; k++) {
      const doll = { ...spawnMotion(value), x: -0.5, z: -4.21, pose: 0, turn: 0, caught: false } as never as ReturnType<typeof spawnMotion> & { x: number; z: number; pose: number; turn: number; caught: boolean };
      const eye = { ...spawnMotion(value), x: 0, z: -1.48, yaw: 0, pitch: 0 };
      let input = { dx: 0, dz: 0, jump: false, crouch: false, run: false, ttl: 1 };
      for (let i = 0; i < 3000; i++) {
        if (i % 40 === 0) {
          const a = r() * Math.PI * 2;
          input = { dx: Math.cos(a), dz: Math.sin(a), jump: r() < 0.3, crouch: r() < 0.1, run: r() < 0.5, ttl: 1 };
        }
        movePlayer(doll as never, { ...input }, [], [], 1 / 60);
        movePlayer(eye as never, { ...input, dx: -input.dz, dz: input.dx }, [doll as never], [], 1 / 60);
        if (!fits(doll as never, [])) { bad.push(`${value} doll ${doll.x.toFixed(2)},${doll.y.toFixed(2)},${doll.z.toFixed(2)} pose ${doll.turn}`); break; }
        if (!canStand(eye as never)) { bad.push(`${value} eye ${eye.x.toFixed(2)},${eye.y.toFixed(2)},${eye.z.toFixed(2)}`); break; }
      }
    }
  }
  expect(bad).toEqual([]);
}, 30000);
