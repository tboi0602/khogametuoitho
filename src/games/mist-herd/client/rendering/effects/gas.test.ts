import { expect, it } from "vitest";
import { Group } from "three";
import { deer } from "../characters/deer/body";
import { rules } from "../../../logic/rules";
import { gasTrails } from "./gas";

it("emits independent puffs at moving tails and clears them after the dash", () => {
  const players = ["0", "1", "2"].map((id, seat) => ({ id, seat, name: id }));
  const state = rules.create({
    matchId: "gas",
    players,
    random: () => 0,
    settings: { soloDeer: false },
  });
  const v = rules.getPlayerView(state, "1");
  const root = new Group();
  const update = gasTrails(root);
  const herd = [deer(), deer()];
  herd.forEach(({ root, animate }, i) => {
    const p = v.actors[i + 1];
    p.boost = 0.89;
    root.position.x = i * 5;
    animate(1, p);
    root.updateMatrixWorld();
  });
  update(v, herd);
  const visible = () => root.children.filter((m) => m.visible);
  expect(visible()).toHaveLength(2);
  expect(visible()[1].position.x).toBeCloseTo(5);
  expect(visible()[0].position.z).toBeGreaterThan(0.7);
  herd[0].root.position.x = 2;
  herd[0].root.updateMatrixWorld();
  v.actors[1].boost = 0.81;
  v.actors[2].boost = 0;
  update(v, herd);
  expect(visible()).toHaveLength(2);
  expect(visible()[0].position.x).toBeCloseTo(0);
  expect(visible()[1].position.x).toBeGreaterThan(1.8);
  v.actors[1].boost = 0;
  update(v, herd);
  expect(visible()).toHaveLength(0);
});
