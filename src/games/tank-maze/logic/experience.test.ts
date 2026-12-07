import { describe, expect, it } from "vitest";
import { tankMazeRules } from "./rules";
import { explode } from "./explosives";

function state() {
  const state = tankMazeRules.create({ matchId: "experience", players: [0, 1, 2].map((seat) => ({ id: `p${seat}`, name: `P${seat}`, seat })), settings: { seed: 1, roundSeconds: 0, turnSpeed: 3 }, random: Math.random });
  state.maze.walls = [];
  Object.assign(state.tanks[0], { x: 100, y: 100, angle: 0 });
  Object.assign(state.tanks[1], { x: 500, y: 300 });
  Object.assign(state.tanks[2], { x: 700, y: 400 });
  state.pickupTimer = 100;
  return state;
}
const input = { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false };
describe("gameplay experience", () => {
  it("allows normal fire while owned bomb fragments are still flying", () => {
    const s = state(); explode(s, "p0", 300, 300);
    tankMazeRules.apply(s, "p0", { ...input, fire: true }, 0);
    tankMazeRules.step(s, 1 / 60, 0);
    expect(s.bullets.some((bullet) => bullet.ownerId === "p0" && !bullet.fragment)).toBe(true);
  });
  it("applies the same turn cap for pointer and keyboard, including angle wrap", () => {
    const pointer = state(), keyboard = state();
    tankMazeRules.apply(pointer, "p0", { ...input, aimAngle: Math.PI }, 0);
    tankMazeRules.apply(keyboard, "p0", { ...input, turnRight: true }, 0);
    tankMazeRules.step(pointer, 1 / 60, 0); tankMazeRules.step(keyboard, 1 / 60, 0);
    expect(pointer.tanks[0].angle).toBeCloseTo(keyboard.tanks[0].angle);
    pointer.tanks[0].angle = Math.PI - .01;
    tankMazeRules.apply(pointer, "p0", { ...input, seq: 2, aimAngle: -Math.PI + .01 }, 0);
    tankMazeRules.step(pointer, 1 / 60, 0);
    expect(pointer.tanks[0].angle).toBeCloseTo(Math.PI + .01);
    expect(tankMazeRules.parseAction({ ...input, aimAngle: NaN })).toBeNull();
  });
  it("reports laser eliminations and the round winner, then clears them next round", () => {
    const s = state(); Object.assign(s.tanks[0], { weapon: "laser", ammo: 1 });
    Object.assign(s.tanks[1], { x: 400, y: 100 }); s.tanks[2].alive = false;
    tankMazeRules.apply(s, "p0", { ...input, fire: true }, 0);
    tankMazeRules.step(s, 1 / 60, 0);
    expect(s.eliminations).toEqual([{ victimId: "p1", sourceId: "p0", weapon: "laser" }]);
    expect(s.roundWinnerId).toBe("p0");
    tankMazeRules.step(s, 2, 2000);
    expect(s.eliminations).toEqual([]); expect(s.roundWinnerId).toBeUndefined();
  });
  it("distinguishes mine shards from bombs and records self hits and draws", () => {
    const s = state();
    s.bullets = [{ id: 900, ownerId: "p0", x: 100, y: 100, vx: 0, vy: 0, age: .2, kind: "frag", fragment: true, sourceWeapon: "mine" }];
    tankMazeRules.step(s, 1 / 60, 0);
    expect(s.eliminations[0]).toEqual({ victimId: "p0", sourceId: "p0", weapon: "mine" });
    s.tanks[1].alive = false; s.tanks[2].alive = false;
    tankMazeRules.step(s, 1 / 60, 0);
    expect(s.roundWinnerId).toBeNull();
    expect(Object.values(s.scores).every((score) => score === 0)).toBe(true);
  });
});
