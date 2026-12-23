import { expect, it } from "vitest";
import { doorway, fruit } from "./forest";
import { rules } from "./rules";
import { computeRoundPoints, exportSeries } from "./scoring";
import { duration } from "./transformation";

const idle = { yaw: 0, forward: 0, side: 0, run: false, use: false, call: false };

it("computes team win points plus individual bonuses accurately", () => {
  expect(
    computeRoundPoints({
      role: "hunter",
      won: true,
      catches: 2,
      reachedNight: false,
      kills: 0,
    }),
  ).toBe(5);
  expect(
    computeRoundPoints({
      role: "deer",
      won: true,
      catches: 0,
      reachedNight: true,
      kills: 1,
    }),
  ).toBe(5);
  expect(
    computeRoundPoints({
      role: "deer",
      won: false,
      catches: 0,
      reachedNight: true,
      kills: 0,
    }),
  ).toBe(1);
});

it("keeps summary null during play, awards sharpshooter badge, and carries room points across rounds", () => {
  const players = [
    { id: "h", name: "An", seat: 0 },
    { id: "d", name: "Bình", seat: 1 },
  ];
  const r1 = rules.create({
    matchId: "r1",
    players,
    random: () => 0,
    settings: { soloDeer: false, hunterId: "h" },
  });
  r1.hide = 0;
  Object.assign(r1.actors[0], { x: 0, z: doorway.z - 2 });
  Object.assign(r1.actors[1], { ...fruit[0], food: 50 });

  // No summary leak during active play.
  expect(rules.getPlayerView(r1, "h").summary).toBeNull();
  expect(rules.getPlayerView(r1, "d").summary).toBeNull();

  // Deer eats a berry, then gets shot cleanly by hunter.
  rules.apply(r1, "d", { ...idle, use: true }, 0);
  rules.step(r1, 1 / 60, 0);
  Object.assign(r1.actors[1], { x: 0, z: doorway.z - 4 });
  rules.apply(r1, "h", { ...idle, use: true }, 0);
  for (let i = 0; i < 10; i++) rules.step(r1, 1 / 60, 0);

  expect(r1.winner).toBe("hunter");
  const summary1 = rules.getPlayerView(r1, "h").summary!;
  expect(summary1.round).toBe(1);
  expect(summary1.mvpId).toBe("h");
  const hunterRow = summary1.players.find((p) => p.id === "h")!;
  const deerRow = summary1.players.find((p) => p.id === "d")!;
  expect(hunterRow).toMatchObject({
    catches: 1,
    wrongShots: 0,
    roundPoints: 4,
    totalPoints: 4,
    wins: 1,
    badge: "Thần tiễn",
  });
  expect(deerRow).toMatchObject({
    berries: 1,
    cause: "shot",
    roundPoints: 0,
    totalPoints: 0,
    wins: 0,
  });

  // Round 2: roles swap, demon reaches night and eliminates hunter -> accumulates totals.
  const carry = exportSeries(summary1, null, "h");
  expect(carry.round).toBe(2);
  const r2 = rules.create({
    matchId: "r2",
    players,
    random: () => 0,
    settings: { soloDeer: false, hunterId: "d", series: carry },
  });
  r2.hide = 0;
  r2.time = 0.01;
  rules.step(r2, 0.02, 0);
  for (let i = 0; i < Math.round(duration * 60); i++) rules.step(r2, 1 / 60, 0);
  Object.assign(r2.actors[0], { x: 0, z: 0 });
  Object.assign(r2.actors[1], { x: 0, z: 1.5 });
  rules.apply(r2, "h", { ...idle, yaw: 0, use: true }, 0);
  rules.step(r2, 1 / 60, 0);

  expect(r2.winner).toBe("herd");
  const summary2 = rules.getPlayerView(r2, "d").summary!;
  expect(summary2.round).toBe(2);
  const an2 = summary2.players.find((p) => p.id === "h")!;
  expect(an2).toMatchObject({
    reachedNight: true,
    kills: 1,
    roundPoints: 5,
    totalPoints: 9,
    wins: 2,
    badge: "Ác mộng trăng máu",
  });
});
