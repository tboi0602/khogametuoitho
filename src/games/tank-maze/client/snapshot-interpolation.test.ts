import { describe, expect, it } from "vitest";
import { createSnapshotInterpolator } from "./snapshot-interpolation";
import { tankMazeRules } from "../logic/rules";
import type { TankInput, TankMazeView } from "../logic/types";

function freeze<T>(value: T): T {
  if (value && typeof value === "object") Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

function view() {
  const state = tankMazeRules.create({ matchId: "smooth", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 1, roundSeconds: 0 }, random: Math.random });
  return structuredClone(tankMazeRules.getPlayerView(state, "p0"));
}
describe("online interpolation", () => {
  it("smooths positions and shortest angle without mutating authority", () => {
    const buffer = createSnapshotInterpolator();
    const a = view(), b = structuredClone(a);
    Object.assign(a.tanks[0], { x: 100, angle: Math.PI - .1 });
    Object.assign(b.tanks[0], { x: 120, angle: -Math.PI + .1 });
    buffer.push(a, 0); buffer.push(b, 50);
    expect(buffer.sample(75)?.tanks[0].x).toBe(110);
    expect(buffer.sample(75)?.tanks[0].angle).toBeCloseTo(Math.PI);
    expect(b.tanks[0].x).toBe(120);
    expect(buffer.sample(500)?.tanks[0].x).toBe(120);
  });
  it("moves the guest's own tank at once, leaves the others and yields to the host", () => {
    const buffer = createSnapshotInterpolator();
    const a = view();
    const input = {seq: 1, forward: true, backward: false, turnLeft: false, turnRight: false, fire: false};
    Object.assign(a.tanks[0], {x: 40, y: 40, angle: 0});
    buffer.push(a, 0, "p0", .1);
    buffer.push(structuredClone(a), 50, "p0", .1);
    const sample = (now: number) => buffer.sample(now, "p0", input, { moveSpeed: 100 })!;
    sample(60);
    expect(sample(76).tanks[0].x).toBeCloseTo(41.6);
    expect(sample(92).tanks[1]).toEqual(a.tanks[1]);
    expect(a.tanks[0].x).toBe(40);
    const b = structuredClone(a);
    b.tanks[0].x = 140;
    buffer.push(b, 100, "p0", .1);
    expect(sample(108).tanks[0].x).toBe(140 + (100 * .016));
    b.tanks[0].alive = false;
    buffer.push(structuredClone(b), 150, "p0", .1);
    expect(sample(160).tanks[0].x).toBe(140);
  });
  it("snaps teleports, deaths and new rounds instead of animating through walls", () => {
    const buffer = createSnapshotInterpolator();
    const a = view(), b = structuredClone(a);
    b.tanks[0].x += 200;
    buffer.push(a, 0); buffer.push(b, 50);
    expect(buffer.sample(50)?.tanks[0].x).toBe(b.tanks[0].x);
    const c = structuredClone(b); c.tanks[0].alive = false; c.tanks[0].x += 10;
    buffer.push(c, 100);
    expect(buffer.sample(100)?.tanks[0]).toEqual(c.tanks[0]);
    const d = structuredClone(a); d.round++;
    buffer.push(d, 150);
    expect(buffer.sample(150)).toBe(d);
    buffer.reset(); expect(buffer.sample(200)).toBeNull();
  });
});

describe("tank prediction in a real match", () => {
  it("drives at once, never writes into host states and ends where the host has the tank", () => {
    const players = [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat }));
    const state = tankMazeRules.create({ matchId: "sync", players, settings: { seed: 1, roundSeconds: 0 }, random: () => 0.5 });
    const publish = () => freeze(structuredClone(tankMazeRules.getPlayerView(state, "p1")));
    const buffer = createSnapshotInterpolator();
    const toHost: Array<{ at: number; input: TankInput }> = [];
    const toGuest: Array<{ at: number; view: TankMazeView }> = [];
    const oneWay = 100, shown: Array<{ x: number; y: number; angle: number }> = [];
    let first: TankMazeView | undefined;
    for (let frame = 0; frame < 300; frame++) {
      const now = frame * 1000 / 60, held = frame >= 60 && frame < 120;
      const input: TankInput = { seq: frame + 1, forward: held, backward: false, turnLeft: held, turnRight: false, fire: false };
      toHost.push({ at: now + oneWay, input });
      while (toHost.length && toHost[0].at <= now) tankMazeRules.apply(state, "p1", toHost.shift()!.input, now);
      tankMazeRules.step(state, 1 / 60, now);
      if (frame % 3 === 0) toGuest.push({ at: now + oneWay, view: publish() });
      while (toGuest.length && toGuest[0].at <= now) {
        first = toGuest.shift()!.view;
        buffer.push(first, now, "p1", oneWay * 2 / 1000 + 0.04);
      }
      const drawn = first && buffer.sample(now, "p1", input, {})?.tanks.find((tank) => tank.playerId === "p1");
      if (drawn) shown.push({ x: drawn.x, y: drawn.y, angle: drawn.angle });
      else shown.push({ x: 0, y: 0, angle: 0 });
    }
    const truth = state.tanks.find((tank) => tank.playerId === "p1")!;
    expect(Math.abs(shown[61].angle - shown[59].angle)).toBeGreaterThan(0.01);
    const steps = shown.slice(20).map((p, i, all) => i ? Math.hypot(p.x - all[i - 1].x, p.y - all[i - 1].y) : 0);
    expect(Math.max(...steps)).toBeLessThan((105 / 60) * 2);
    expect(shown.at(-1)!.x).toBeCloseTo(truth.x, 0);
    expect(shown.at(-1)!.y).toBeCloseTo(truth.y, 0);
    expect(shown.at(-1)!.angle).toBeCloseTo(truth.angle, 1);
  });
});
