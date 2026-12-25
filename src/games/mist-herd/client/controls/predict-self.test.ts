import { describe, expect, it } from "vitest";
import { rules } from "../../logic/rules";
import { settings } from "../../logic/settings";
import { selfPrediction } from "./predict-self";

const players = [{ id: "a", name: "A", seat: 0 }, { id: "b", name: "B", seat: 1 }];
function deerView() {
  const state = rules.create({ players, matchId: "m", random: () => 0.3, settings: { config: settings({}), soloDeer: false, hunterId: "a" } });
  return { state, view: () => rules.getPlayerView(state, "b") };
}
const walk = { yaw: 0, forward: 1, side: 0, run: false };
const still = { ...walk, forward: 0 };

describe("guest self prediction", () => {
  it("moves on the first tick, before the host has heard about it", () => {
    const { view } = deerView();
    const start = view();
    const self = selfPrediction();
    self.step(start, walk, 1 / 60);
    const drawn = self.apply(start, 1).actors[start.me];
    expect(Math.hypot(drawn.x - start.actors[start.me].x, drawn.z - start.actors[start.me].z)).toBeGreaterThan(0.02);
    expect(drawn.moving).toBe(true);
  });
  it("settles on the host position once the player stops", () => {
    const { view } = deerView();
    const start = view();
    const self = selfPrediction();
    for (let i = 0; i < 10; i++) self.step(start, walk, 1 / 60);
    for (let i = 0; i < 60; i++) {
      self.step(start, still, 1 / 60);
      if (i % 3 === 0) self.correct(start, 0.1);
    }
    const drawn = self.apply(start, 1).actors[start.me];
    expect(drawn.x).toBeCloseTo(start.actors[start.me].x, 1);
    expect(drawn.z).toBeCloseTo(start.actors[start.me].z, 1);
  });
  it("gives way when the host moved the character far off", () => {
    const { view } = deerView();
    const start = view();
    const self = selfPrediction();
    self.step(start, still, 1 / 60);
    const jumped = { ...start, actors: start.actors.map((a, i) => i === start.me ? { ...a, x: a.x + 5 } : a) };
    self.correct(jumped, 0.1);
    expect(self.apply(jumped, 1)).toBe(jumped);
  });
});
