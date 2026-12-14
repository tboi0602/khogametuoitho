import { it, expect } from "vitest";
import * as T from "three";
import { deer } from "./body";
import { instancedHerd } from "./herd";
import { rules } from "../../../../logic/rules";
it("preserves the twelve ordered moving parts on all 109 skeletons", () => {
  const scene = instancedHerd();
  expect(scene.models).toHaveLength(109);
  const expected = scene.group.children.map((m) => (m as T.Mesh).geometry);
  expect(expected).toHaveLength(12);
  for (const { root } of scene.models) {
    for (const name of [
      "spine",
      "eyes",
      "face",
      "tail",
      "leg0",
      "leg1",
      "leg2",
      "leg3",
    ])
      expect(root.getObjectByName(name)).toBeDefined();
    let j = 0;
    root.traverse((m) => {
      if (m instanceof T.Mesh) expect(m.geometry).toBe(expected[j++]);
    });
    expect(j).toBe(12);
  }
  expect(
    expected.reduce((sum, g) => sum + g.attributes.position.count / 3, 0),
  ).toBeLessThan(6560 * 1.8);
});
it("animates stance, grazing, alarm, sprint and landing with finite transforms", () => {
  const s = rules.create({
    matchId: "pose",
    players: ["0", "1"].map((id, seat) => ({ id, name: id, seat })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  const p = rules.getPlayerView(s, "1").actors[1],
    model = deer();
  let t = 0;
  for (const action of [
    {},
    { eating: true },
    { calling: true },
    { running: true, moving: true },
    { jump: 0.5 },
    {},
  ]) {
    for (let i = 0; i < 40; i++)
      model.animate((t += 1 / 60), { ...p, ...action });
    model.root.updateMatrixWorld();
    model.root.traverse((m) =>
      expect(m.matrixWorld.elements.every(Number.isFinite)).toBe(true),
    );
  }
});
