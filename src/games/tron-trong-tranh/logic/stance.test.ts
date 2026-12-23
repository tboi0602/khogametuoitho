import { it, expect } from "vitest";
import { rules } from "./rules";
import { lobbySeconds, portalSeconds } from "./lobby";
import { poses, fits } from "./doll";
import { maps, type MapId } from "./maps/catalog";
import { movePlayer } from "./movement";
import { world } from "./maps/world";

function game(map: MapId) {
  const s = rules.create({
    matchId: "wall",
    players: ["a", "b"].map((id, seat) => ({ seat, id, name: id })),
    random: () => 0,
    settings: { round: 0, hide: 90, seek: 120, map },
  });
  for (const time of [lobbySeconds, portalSeconds]) rules.step(s, time, 0);
  return s;
}
it.each(maps)(
  "keeps Shift + jump attached and fits all 25 poses on walls in $value",
  ({ value }) => {
    const s = game(value),
      d = s.dolls[0];
    Object.assign(d, { x: 0, z: -4.6 });
    for (let i = 0; i < 40; i++)
      movePlayer(
        d,
        { dx: 0, dz: -1, jump: true, run: true, crouch: false, ttl: 1 },
        [],
        [],
        1 / 60,
      );
    expect(d.climbing).toBe(true);
    expect(d.y).toBeGreaterThan(0.65);
    for (let pose = 0; pose < poses.length; pose++) {
      expect(
        rules.apply(s, d.id, { type: "stance", pose }, 0),
        poses[pose],
      ).toBe(true);
      movePlayer(d, undefined, [], [], 1 / 60);
      expect(fits(d, [])).toBe(true);
      expect(d.climbing, poses[pose]).toBe(true);
    }
  },
);
it("keeps the solo seeker out of paint and whistle actions during search", () => {
  const s = game("farm");
  s.phase = "seek";
  s.dolls[0].id = s.seeker;
  expect(
    rules.apply(
      s,
      s.seeker,
      { type: "paint", skin: s.dolls[0].skin, seq: 1 },
      10,
    ),
  ).toBe(false);
  expect(rules.apply(s, s.seeker, { type: "whistle" }, 10)).toBe(false);
});
it("sends one stationary whistle per cooldown to the hunter", () => {
  const s = game("hotel"),
    p = s.dolls[0],
    a = { type: "whistle" } as const;
  expect(rules.apply(s, p.id, a, 0)).toBe(false);
  s.phase = "seek";
  expect(rules.apply(s, p.id, a, 0)).toBe(true);
  const x = p.x;
  p.x++;
  expect(rules.getPlayerView(s, s.seeker).dolls[0].whistle?.x).toBe(x);
  expect(rules.apply(s, p.id, a, 1)).toBe(false);
  s.time -= 3;
  expect(rules.apply(s, p.id, a, 2)).toBe(true);
  p.caught = true;
  s.time -= 3;
  expect(rules.apply(s, p.id, a, 3)).toBe(false);
});
it("drops a doll cleanly onto an elevated balcony slab", () => {
  const s = game("mansion"),
    p = s.dolls[0];
  const deck = world("mansion").visuals.find(
    (b) => Math.abs(b.y + b.h / 2 - 3.6) < 0.05 && b.z < -14,
  )!;
  Object.assign(p, {
    x: 0,
    z: deck.z,
    y: 4.1,
    ground: false,
  });
  for (let i = 0; i < 70; i++) movePlayer(p, undefined, [], [], 1 / 60);
  expect(p.y).toBeCloseTo(3.6, 2);
  expect(p.ground).toBe(true);
});
