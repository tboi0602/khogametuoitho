import { describe, expect, it } from "vitest";
import { stepFragment } from "./fragments";
import { explode } from "./explosives";
import { tankMazeRules } from "./rules";
import type { Bullet, Maze } from "./types";

const maze: Maze = { seed: 1, width: 800, height: 600, cellSize: 80, spawns: [], walls: [{ x: 120, y: 0, width: 25, height: 600 }, { x: 180, y: 0, width: 5, height: 600 }] };
const shard = (): Bullet => ({ id: 9, ownerId: "p0", x: 100, y: 200, vx: 300, vy: 0, age: 0, fragment: true, kind: "frag" });

describe("bomb fragments", () => {
  it("keeps shards alive across a large map and removes them at the boundary", () => {
    const state = tankMazeRules.create({ matchId: "full-map", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 1, roundSeconds: 0 }, random: Math.random });
    state.maze = { ...maze, width: 1800, height: 1000, walls: [120, 180, 400, 600, 1000].map((x) => ({ x, y: 0, width: 5, height: 1000 })) };
    Object.assign(state.tanks[0], { x: 60, y: 800 });
    Object.assign(state.tanks[1], { x: 1600, y: 800 });
    state.pickupTimer = 100;
    state.bullets = [shard()];
    for (let i = 0; i < 240; i++) tankMazeRules.step(state, 1 / 60, i * 1000 / 60);
    expect(state.bullets).toHaveLength(1);
    expect(state.bullets[0].age).toBeGreaterThan(2.5);
    expect(state.bullets[0].x).toBeGreaterThan(600);
    for (let i = 0; i < 1000; i++) tankMazeRules.step(state, 1 / 60, i * 1000 / 60);
    expect(state.bullets).toHaveLength(0);
    expect(state.tanks.every((tank) => tank.alive)).toBe(true);
  });
  it("scatters at uneven angles and speeds, deterministically for a shared seed", () => {
    const make = () => tankMazeRules.create({ matchId: "scatter", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 42, roundSeconds: 0 }, random: Math.random });
    const a = make(), b = make();
    a.maze.walls = []; b.maze.walls = [];
    explode(a, "p0", 200, 200); explode(b, "p0", 200, 200);
    expect(a.bullets).toEqual(b.bullets);
    expect(a.bullets).toHaveLength(48);
    const speeds = a.bullets.map((bullet) => Math.hypot(bullet.vx, bullet.vy));
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(100);
    const angles = a.bullets.map((bullet) => Math.atan2(bullet.vy, bullet.vx)).sort((a, b) => a - b);
    const gaps = angles.slice(1).map((angle, i) => angle - angles[i]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(.3);
    a.bullets = []; explode(a, "p0", 200, 200);
    expect(a.bullets).not.toEqual(b.bullets);
  });

  it("sticks briefly at each wall then penetrates while losing speed", () => {
    const bullet = shard();
    stepFragment(bullet, maze, [], .1);
    expect(bullet.stopped).toBe(true);
    expect(bullet.x).toBeLessThan(120);
    const contact = bullet.x;
    stepFragment(bullet, maze, [], .04);
    expect(bullet.x).toBe(contact);
    expect(bullet.stopped).toBe(true);
    for (let i = 0; i < 50; i++) stepFragment(bullet, maze, [], 1 / 60);
    expect(bullet.x).toBeGreaterThan(185);
    expect(bullet.stopped).toBe(false);
    expect(bullet.piercedWalls).toEqual([0, 1]);
    expect(bullet.vx).toBeGreaterThan(0);
    expect(bullet.vx).toBeLessThan(300);
  });

  it("preserves tank hits after penetrating a wall", () => {
    const state = tankMazeRules.create({ matchId: "penetrate", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 1, roundSeconds: 0 }, random: Math.random });
    state.maze = { ...maze, walls: maze.walls.slice(0, 1) };
    Object.assign(state.tanks[0], { x: 60, y: 400 });
    Object.assign(state.tanks[1], { x: 200, y: 200 });
    state.pickupTimer = 100;
    state.bullets = [shard()];
    for (let i = 0; i < 45; i++) tankMazeRules.step(state, 1 / 60, i * 1000 / 60);
    expect(state.tanks[1].alive).toBe(false);
    expect(state.scores.p0).toBe(1);
  });
});
