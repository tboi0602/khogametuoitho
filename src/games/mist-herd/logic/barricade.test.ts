import { expect, it } from "vitest";
import { doorway, lodge } from "./forest";
import { rules } from "./rules";
import { BARRICADE_MAX_HP } from "./barricade";
import { recovery } from "./wendigo";

const idle = { yaw: 0, forward: 0, side: 0, run: false, use: false, call: false };

function nightState(barricade = true) {
  const s = rules.create({
    matchId: "barricade",
    players: ["0", "1"].map((id, seat) => ({ id, name: id, seat })),
    random: () => 0,
    settings: { soloDeer: false, config: { barricade } as never },
  });
  s.hide = 0;
  s.night = true;
  s.open = false;
  Object.assign(s.actors[0], { x: 0, z: lodge.z - 2.1 });
  Object.assign(s.actors[1], { x: 0, z: doorway.z - 1.4 });
  return s;
}

it("allows the hunter inside to barricade once and requires three demon strikes to break", () => {
  const s = nightState(true);
  expect(rules.getPlayerView(s, "0").barricade.canSet).toBe(true);

  rules.apply(s, "0", { ...idle, use: true }, 0);
  rules.step(s, 1 / 60, 0);
  expect(s.barricadeHp).toBe(BARRICADE_MAX_HP);
  expect(s.barricadeUsed).toBe(true);
  expect(s.open).toBe(false);

  // Demon pressing E cannot open a barricaded door.
  rules.apply(s, "1", { ...idle, door: true }, 0);
  rules.step(s, 1 / 60, 0);
  expect(s.open).toBe(false);
  expect(s.barricadeHp).toBe(3);

  // Demon strikes facing the doorway (+z is yaw = Math.PI).
  for (let hit = 1; hit <= 3; hit++) {
    s.actors[1].cool = 0;
    rules.apply(s, "1", { ...idle, yaw: Math.PI, use: true }, 0);
    rules.step(s, 1 / 60, 0);
    expect(s.barricadeHp).toBe(3 - hit);
    expect(s.actors[1].cool).toBeCloseTo(recovery, 2);
  }
  expect(s.open).toBe(true);

  // Hunter cannot barricade a second time in the same round.
  s.open = false;
  expect(rules.getPlayerView(s, "0").barricade.canSet).toBe(false);
  rules.apply(s, "0", { ...idle, use: true }, 0);
  rules.step(s, 1 / 60, 0);
  expect(s.barricadeHp).toBe(0);
});

it("lets the hunter inside unbolt with E and respects the feature toggle", () => {
  const s = nightState(true);
  rules.apply(s, "0", { ...idle, use: true }, 0);
  rules.step(s, 1 / 60, 0);
  expect(s.barricadeHp).toBe(3);

  s.latch = 0;
  rules.apply(s, "0", { ...idle, door: true }, 0);
  rules.step(s, 1 / 60, 0);
  expect(s.barricadeHp).toBe(0);
  expect(s.open).toBe(true);

  const disabled = nightState(false);
  expect(rules.getPlayerView(disabled, "0").barricade.canSet).toBe(false);
  rules.apply(disabled, "0", { ...idle, use: true }, 0);
  rules.step(disabled, 1 / 60, 0);
  expect(disabled.barricadeHp).toBe(0);
});
