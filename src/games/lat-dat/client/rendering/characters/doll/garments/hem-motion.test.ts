import * as T from "three";
import { expect, it } from "vitest";
import { createHemMotion } from "./hem-motion";

function shirt() {
  const hips = new T.Bone();
  const root = new T.Group();
  root.add(hips);
  const motion = createHemMotion(hips);
  const step = (dt = 1 / 60) => motion.update(dt, root);
  step(0);
  return { hips, root, step, panels: motion.bones };
}

it("lets the hem trail a run and jump, then settles at rest", () => {
  const { hips, step, panels } = shirt();
  for (let i = 0; i < 12; i++) {
    hips.position.z += 0.05;
    hips.position.y += 0.04;
    step();
    for (const panel of panels) expect(panel.position.length()).toBeLessThanOrEqual(0.019001);
  }
  for (const panel of panels) {
    expect(panel.position.z).toBeLessThan(-0.004);
    expect(panel.position.y).toBeLessThan(-0.003);
  }
  for (let i = 0; i < 120; i++) step();
  for (const panel of panels) expect(panel.position.length()).toBeLessThan(0.0001);
});

it("moves the two sides independently on turns and resets across teleports", () => {
  const { root, hips, step, panels } = shirt();
  for (let i = 0; i < 6; i++) {
    root.rotation.y += 0.08;
    step();
  }
  expect(panels[0].position.z).toBeGreaterThan(0.001);
  expect(panels[1].position.z).toBeLessThan(-0.001);
  hips.position.x = 20;
  step();
  for (const panel of panels) expect(panel.position.length()).toBe(0);
  hips.position.y = 0.4;
  step(0.5);
  for (const panel of panels) expect(panel.position.length()).toBe(0);
});
