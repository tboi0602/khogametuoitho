import { doorway } from "../../logic/forest";
import { it, expect } from "vitest";
import { rules } from "../../logic/rules";
import { motionBuffer, tickSeconds, publishEvery } from "./motion";
import { chaseCamera } from "./chase-camera";
function setup() {
  const s = rules.create({
    matchId: "smooth",
    players: [{ id: "a", seat: 0, name: "a" }],
    settings: { soloDeer: false },
    random: () => 0,
  });
  s.hide = 0;
  return { s, view: () => rules.getPlayerView(s, "a"), motion: motionBuffer() };
}
it.each([60, 120, 144])(
  "interpolates constant movement at %i Hz without moving the simulation",
  (hz) => {
    const { s, view, motion } = setup();
    let latest = view(),
      acc = 0,
      prev = 0;
    s.actors[0].x = 0;
    for (let i = 0; i < hz; i++) {
      acc += 1 / hz;
      while (acc >= tickSeconds) {
        motion.beforeStep(s);
        s.actors[0].x += 3 * tickSeconds;
        if (++s.tick % publishEvery === 0) latest = view();
        acc -= tickSeconds;
      }
      const actual = s.actors[0].x;
      const x = motion.sample(latest, s, acc, 1 / hz).actors[0].x;
      if (i > hz / 60 + 1) expect(x - prev).toBeCloseTo(3 / hz, 6);
      expect(s.actors[0].x).toBe(actual);
      prev = x;
    }
  },
);
it("smooths uneven guest delivery without extrapolating past the latest state", () => {
  const { s, view, motion } = setup();
  let latest = view(),
    prev = 0;
  motion.receive(latest);
  for (let i = 1; i <= 66; i++) {
    if (i % 6 === 4 || i % 6 === 0) {
      s.tick += 3;
      s.actors[0].x += 0.3;
      latest = view();
      motion.receive(latest);
    }
    const x = motion.sample(latest, null, 0, tickSeconds).actors[0].x;
    expect(x).toBeLessThanOrEqual(latest.actors[0].x);
    if (i > 6) {
      expect(x - prev).toBeGreaterThan(0.075);
      expect(x - prev).toBeLessThan(0.125);
    }
    prev = x;
  }
});
it("keeps the camera in front of a wall and eases back out", () => {
  const chase = chaseCamera("oak");
  const p = { x: 0, z: doorway.z + 2.5 };
  const near = chase(p, Math.PI, 5, false, tickSeconds);
  expect(near).toBeLessThan(2.5);
  const next = chase(p, Math.PI, 5, true, tickSeconds);
  expect(next).toBeGreaterThan(near);
  expect(next).toBeLessThan(3.1);
});

it("absorbs 150ms snapshot batches without repeated freezes or position jumps after buffering", () => {
  const { s, view, motion } = setup();
  let latest = view(), previous = 0;
  motion.receive(latest, 0);
  for (let i = 1; i <= 360; i++) {
    if (i % 9 === 0) {
      // Three 20Hz states arrive together after an uneven background delivery.
      for (let j = 0; j < 3; j++) {
        s.tick += 3;
        s.actors[0].x += 0.15;
        latest = view();
        motion.receive(latest, i * tickSeconds * 1000);
      }
    }
    const x = motion.sample(latest, null, 0, tickSeconds).actors[0].x;
    expect(x).toBeLessThanOrEqual(latest.actors[0].x);
    if (i > 180) {
      expect(x - previous).toBeGreaterThan(0.035);
      expect(x - previous).toBeLessThan(0.065);
    }
    previous = x;
  }
});
