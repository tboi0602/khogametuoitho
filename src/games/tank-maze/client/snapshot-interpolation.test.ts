import { describe, expect, it } from "vitest";
import { createSnapshotInterpolator } from "./snapshot-interpolation";
import { tankMazeRules } from "../logic/rules";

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
