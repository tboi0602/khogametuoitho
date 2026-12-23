import { expect, it } from "vitest";
import { rules } from "../logic/rules";
import { computeTension } from "./tension";

function setup() {
  const s = rules.create({
    matchId: "tension",
    players: ["0", "1"].map((id, seat) => ({ id, name: id, seat })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  s.hide = 0;
  return s;
}

it("never leaks deer proximity to a daytime hunter", () => {
  const s = setup();
  Object.assign(s.actors[0], { x: 0, z: 0 });
  Object.assign(s.actors[1], { x: 0, z: 1 });
  expect(computeTension(rules.getPlayerView(s, "0"))).toEqual({
    danger: 0,
    starving: 0,
    beatSeconds: 1.05,
  });
});

it("ramps danger and starvation for daytime deer as hunter closes in", () => {
  const s = setup();
  Object.assign(s.actors[0], { x: 0, z: 0 });
  Object.assign(s.actors[1], { x: 0, z: 20, food: 80 });
  expect(computeTension(rules.getPlayerView(s, "1")).danger).toBe(0);

  s.actors[1].z = 8.5;
  s.actors[1].food = 15;
  const mid = computeTension(rules.getPlayerView(s, "1"));
  expect(mid.danger).toBeCloseTo(0.5, 1);
  expect(mid.starving).toBeCloseTo(0.5, 1);
  expect(mid.beatSeconds).toBeLessThan(0.8);
});

it("warns hunters at night when a demon approaches", () => {
  const s = setup();
  s.night = true;
  Object.assign(s.actors[0], { x: 0, z: 0 });
  Object.assign(s.actors[1], { x: 0, z: 6 });
  const t = computeTension(rules.getPlayerView(s, "0"));
  expect(t.danger).toBeGreaterThan(0.7);
  expect(t.beatSeconds).toBeLessThan(0.6);
});
