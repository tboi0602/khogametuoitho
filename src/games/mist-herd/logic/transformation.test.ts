import { duration } from "./transformation";
import { it, expect } from "vitest";
import { rules } from "./rules";
import { herdCodec } from "./herd-codec";
import { decks } from "./water";
import { inReach } from "./wendigo";

function setup() {
  const s = rules.create({
    matchId: "moon",
    players: ["0", "1"].map((id, seat) => ({ id, seat, name: id })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  s.hide = 0;
  s.time = 0.01;
  Object.assign(s.actors[0], { x: 0, z: 9 });
  Object.assign(s.actors[1], { x: 0, z: 11 });
  rules.step(s, 1 / 60, 0);
  return s;
}
const use = {
  yaw: 0,
  pitch: 0,
  forward: 0,
  side: 0,
  run: false,
  use: true,
  call: false,
};
it("repeats the same event across snapshots, gates actions and preserves the night clock", () => {
  const s = setup();
  const phases = new Set<string>();
  for (let i = 0; i < Math.round(duration * 60); i++) {
    const v = rules.getPlayerView(s, "0");
    expect(v.change?.tick).toBe(1);
    expect(v.change?.spot).toEqual({ x: 0, z: 11 });
    phases.add(v.change!.phase);
    expect(rules.apply(s, "1", { ...use, forward: 1 }, 0)).toBe(false);
    if (i === 45)
      expect(
        herdCodec.decode(JSON.parse(JSON.stringify(herdCodec.encode(v)))),
      ).toEqual(v);
    rules.step(s, 1 / 60, 0);
  }
  expect([...phases]).toEqual(["warning", "morph", "blend"]);
  expect(s.time).toBe(25);
  expect(s.change).toBeNull();
  expect(s.actors[1].z).toBe(11);
  expect(s.winner).toBeNull();
});
it("matches the reticle and strike with yaw, pitch, rail blocking and recovery", () => {
  const s = setup();
  for (let i = 0; i < Math.round(duration * 60); i++) rules.step(s, 1 / 60, 0);
  const [h, d] = s.actors;
  const view = () => rules.getPlayerView(s, "1");
  rules.apply(s, "1", { ...use, yaw: Math.PI }, 0);
  expect(view().inReach).toBe(false);
  rules.step(s, 1 / 60, 0);
  expect(view().attackCooldown).toBe(0.8);
  expect(view().actors[1].strike).toBe(true);
  rules.apply(s, "1", { ...use, pitch: 0.8 }, 0);
  expect(view().inReach).toBe(false);
  rules.apply(s, "1", { ...use }, 0);
  expect(view().inReach).toBe(true);
  rules.step(s, 1 / 60, 0);
  expect(h.alive).toBe(true);
  d.cool = 0;
  rules.step(s, 1 / 60, 0);
  expect(s.winner).toBe("herd");
  const t = setup(),
    deck = decks[1];
  Object.assign(t.actors[0], { x: deck.x + 1.96, z: deck.z });
  Object.assign(t.actors[1], {
    x: deck.x + 0.74,
    z: deck.z,
    input: { ...use, yaw: Math.PI / 2, pitch: -0.85 },
  });
  expect(inReach(t, t.actors[1])).toBeUndefined();
});
