import { describe, expect, it } from "vitest";
import { circleHitsWall, createMaze, seededRandom } from "./maze";
import { tankMazeRules } from "./rules";

const players = [{ id: "p1", name: "Minh", seat: 0 }, { id: "p2", name: "Lan", seat: 1 }];

describe("Tank Maze", () => {
  it("activates the basic tank ammo-speed skill for six seconds with a 20s cooldown", () => {
    const state = tankMazeRules.create({ matchId: "skill-speed", players, settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    const tank = state.tanks[0];
    tank.x = 100; tank.y = 100; tank.angle = 0;
    tankMazeRules.apply(state, tank.playerId, { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false, skill: true }, 0);
    tankMazeRules.step(state, 1 / 60, 16);
    expect(tank.skillCooldown).toBe(0);
    expect(tank.skillTime).toBeCloseTo(6, 1);
    tankMazeRules.apply(state, tank.playerId, { seq: 2, forward: false, backward: false, turnLeft: false, turnRight: false, fire: true, skill: false }, 16);
    tankMazeRules.step(state, 1 / 60, 32);
    expect(Math.hypot(state.bullets[0].vx, state.bullets[0].vy)).toBeCloseTo(155 * 1.65, 1);
    tankMazeRules.apply(state, tank.playerId, { seq: 3, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false, skill: true }, 32);
    tankMazeRules.step(state, 1 / 60, 48);
    expect(tank.skillTime).toBeLessThan(6);
    tankMazeRules.step(state, 6, 48);
    expect(tank.skillTime).toBe(0);
    expect(tank.skillCooldown).toBeCloseTo(20, 1);
  });
  it("activates Luffy Gear 2 to boost movement and turning without boosting bullets", () => {
    const state = tankMazeRules.create({ matchId: "gear-2", players: [{ ...players[0], character: "luffy" } , players[1]], settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    const tank = state.tanks[0];
    tank.angle = 0;
    tankMazeRules.apply(state, tank.playerId, { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: true, fire: false, skill: true }, 0);
    tankMazeRules.step(state, 0.1, 16);
    expect(tank.skillTime).toBeCloseTo(6, 1);
    expect(tank.angle).toBeCloseTo(4.5 * 1.55 * 0.1, 2);
  });
  it("marks Zoro's ordinary rounds as blue crescent blades while the skill is active", () => {
    const state = tankMazeRules.create({ matchId: "zoro-skill", players: [{ ...players[0], character: "zoro" }, players[1]], settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    const tank = state.tanks[0];
    tank.x = 100; tank.y = 100; tank.angle = 0;
    tankMazeRules.apply(state, tank.playerId, { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false, skill: true }, 0);
    tankMazeRules.step(state, 1 / 60, 16);
    tankMazeRules.apply(state, tank.playerId, { seq: 2, forward: false, backward: false, turnLeft: false, turnRight: false, fire: true, skill: false }, 16);
    tankMazeRules.step(state, 1 / 60, 32);
    expect(state.bullets[0].crescent).toBe(true);
  });
  it("gives up to ten players their own spawn room and rejects an eleventh", () => {
    const ten = Array.from({ length: 10 }, (_, seat) => ({ id: `p${seat}`, name: `P${seat}`, seat }));
    for (const seed of [1, 2, 3, 99, 4242]) {
      const state = tankMazeRules.create({ matchId: "ten", players: ten, settings: { roundSeconds: 90, seed }, random: Math.random });
      expect(new Set(state.tanks.map((tank) => `${tank.x},${tank.y}`)).size).toBe(10);
    }
    expect(() => tankMazeRules.create({ matchId: "eleven", players: [...ten, { id: "p10", name: "P10", seat: 10 }], settings: { roundSeconds: 90, seed: 1 }, random: Math.random })).toThrow();
  });

  it("supports a three-player round and awards only the last survivor", () => {
    const state = tankMazeRules.create({ matchId: "three", players: [...players, { id: "p3", name: "P3", seat: 2 }], settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    expect(state.tanks).toHaveLength(3);
    expect(new Set(state.tanks.map((tank) => `${tank.x},${tank.y}`)).size).toBe(3);
    state.tanks[0].alive = false;
    tankMazeRules.step(state, 1 / 60, 0);
    expect(state.phase).toBe("playing");
    expect(state.scores).toEqual({ p1: 0, p2: 0, p3: 0 });
    state.tanks[1].alive = false;
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.scores).toEqual({ p1: 0, p2: 0, p3: 1 });
    tankMazeRules.step(state, 1.3, 1300);
    expect(state.tanks.every((tank) => tank.alive)).toBe(true);
    expect(state.scores.p3).toBe(1);
  });

  it("varies arena dimensions and preserves a tank-sized route to every room", () => {
    const dimensions = new Set<string>();
    for (let seed = 0; seed < 30; seed += 1) {
      const maze = createMaze(seed);
      dimensions.add(`${maze.width}:${maze.height}`);
      const cols = maze.width / maze.cellSize;
      const rows = maze.height / maze.cellSize;
      const visited = new Set([0]);
      const queue = [0];
      for (let i = 0; i < queue.length; i += 1) {
        const index = queue[i];
        const x = index % cols;
        const y = Math.floor(index / cols);
        for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows || visited.has(ny * cols + nx)) continue;
          const midX = (x + nx + 1) * maze.cellSize / 2;
          const midY = (y + ny + 1) * maze.cellSize / 2;
          if (circleHitsWall(midX, midY, 13, maze.walls)) continue;
          visited.add(ny * cols + nx); queue.push(ny * cols + nx);
        }
      }
      expect(visited.size).toBe(cols * rows);
    }
    expect(dimensions.size).toBeGreaterThan(10);
  });

  it("generates landscape arenas for normal matches", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const maze = createMaze(seed, undefined, undefined, 80, 10);
      expect(maze.width).toBeGreaterThan(maze.height);
    }
  });
  it("keeps scoring and starting new rounds beyond five wins", () => {
    const state = tankMazeRules.create({ matchId: "endless", players, settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    for (let round = 1; round <= 12; round += 1) {
      state.tanks[1].alive = false;
      tankMazeRules.step(state, 1 / 60, round * 2000);
      expect(state.scores.p1).toBe(round);
      expect(state.phase).toBe("round-end");
      expect(state.result).toBeNull();
      tankMazeRules.step(state, 2, round * 2000 + 1800);
      expect(state.phase).toBe("playing");
      expect(state.round).toBe(round + 1);
      expect(state.scores.p1).toBe(round);
      expect(state.tanks.every((tank) => tank.alive)).toBe(true);
    }
  });
  it.each(["laser", "shotgun", "gatling", "homing"] as const)("collects and fires %s, then returns to normal ammunition", (kind) => {
    const state = tankMazeRules.create({ matchId: "skills", players, settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    const tank = state.tanks[0];
    tank.x = 45; tank.y = 45; tank.angle = 0;
    state.pickups.push({ id: 99, x: tank.x, y: tank.y, kind });
    tankMazeRules.step(state, 1 / 60, 0);
    expect(tank.weapon).toBe(kind);
    expect(state.pickups).toHaveLength(0);
    state.pickups.push({ id: 100, x: tank.x, y: tank.y, kind: kind === "laser" ? "homing" : "laser" });
    tankMazeRules.step(state, 1 / 60, 8);
    expect(tank.weapon).toBe(kind);
    expect(state.pickups).toHaveLength(1);
    tank.ammo = 1;
    if (kind === "gatling") tank.charge = -1;
    tankMazeRules.apply(state, tank.playerId, { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: false, fire: true }, 0);
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.bullets).toHaveLength(kind === "laser" ? 0 : kind === "shotgun" ? 20 : 1);
    expect(state.lasers).toHaveLength(kind === "laser" ? 1 : 0);
    expect(state.bullets.every((bullet) => bullet.kind === kind)).toBe(true);
    expect(tank.weapon).toBeNull();
    expect(tank.ammo).toBe(0);
  });

  it("spawns pickups away from walls and clears them between rounds", () => {
    const state = tankMazeRules.create({ matchId: "skills", players, settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    for (let frame = 0; frame < 250; frame += 1) tankMazeRules.step(state, 1 / 60, frame * 16);
    expect(state.pickups.length).toBeGreaterThan(0);
    for (const item of state.pickups) expect(circleHitsWall(item.x, item.y, 22, state.maze.walls)).toBe(false);
    state.tanks[1].alive = false;
    tankMazeRules.step(state, 1 / 60, 5000);
    tankMazeRules.step(state, 2, 7000);
    expect(state.pickups).toHaveLength(0);
    expect(state.tanks.every((tank) => tank.weapon === null)).toBe(true);
  });
  it("keeps arenas navigable with clear spawn points", () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const arena = createMaze(seed);
      const occupied = arena.walls.reduce((area, wall) => area + wall.width * wall.height, 0);
      expect(occupied / (arena.width * arena.height)).toBeLessThan(.15);
      for (const spawn of arena.spawns) {
        expect(circleHitsWall(spawn.x, spawn.y, 13, arena.walls)).toBe(false);
      }
    }
  });

  it("changes the arena after a round and fires slower bullets", () => {
    const state = tankMazeRules.create({ matchId: "m1", players, settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    tankMazeRules.apply(state, "p1", { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: false, fire: true }, 0);
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.bullets).toHaveLength(1);
    expect(Math.hypot(state.bullets[0].vx, state.bullets[0].vy)).toBeCloseTo(155);
    const original = state.maze;
    state.tanks[1].alive = false;
    tankMazeRules.step(state, 1 / 60, 32);
    tankMazeRules.step(state, 2, 2032);
    expect(state.maze).not.toEqual(original);
  });
  it("generates a reproducible maze", () => {
    expect(createMaze(42)).toEqual(createMaze(42));
    expect(createMaze(42)).not.toEqual(createMaze(43));
    expect(seededRandom(9)()).toBe(seededRandom(9)());
  });

  it("starts clean with two live tanks", () => {
    const state = tankMazeRules.create({ matchId: "m1", players, settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    expect(state.tanks).toHaveLength(2);
    expect(state.tanks.every((tank) => tank.alive)).toBe(true);
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
  });

  it("rejects old input sequences", () => {
    const state = tankMazeRules.create({ matchId: "m1", players, settings: { roundSeconds: 90, seed: 2 }, random: Math.random });
    const action = { seq: 2, forward: true, backward: false, turnLeft: false, turnRight: false, fire: false };
    expect(tankMazeRules.apply(state, "p1", action, 0)).toBe(true);
    expect(tankMazeRules.apply(state, "p1", { ...action, seq: 1 }, 0)).toBe(false);
  });

  it("does not end a round based on elapsed time", () => {
    const state = tankMazeRules.create({ matchId: "m1", players, settings: { roundSeconds: .001, seed: 2 }, random: Math.random });
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.phase).toBe("playing");
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
  });
});
