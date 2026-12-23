import { expect, it } from "vitest";
import { lobbySeconds, portalSeconds, chooseHunters, hunterCount, lobbySeats } from "./lobby";
import { rules } from "./rules";

function start(n: number, extra: Record<string, unknown> = {}) {
  const players = Array.from({ length: n }, (_, seat) => ({
    seat,
    id: String(seat),
    name: "N" + seat,
  }));
  const s = rules.create({
    matchId: "a",
    players,
    settings: { round: 0, hide: 90, seek: 120, ...extra },
    random: () => 0.45,
  });
  rules.step(s, lobbySeconds, 0);
  rules.step(s, portalSeconds, 0);
  for (const p of s.players) rules.apply(s, p.id, { type: "ready" }, 0);
  rules.step(s, 0.05, 0);
  rules.step(s, 12, 0);
  return s;
}
const shot = (yaw: number, pitch: number) => ({
  type: "fire" as const,
  yaw,
  pitch,
  dx: 0,
  dz: 0,
});

it("limits the seeker count so at least one hider remains", () => {
  expect(hunterCount(2, 3)).toBe(1);
  expect(hunterCount(5, 2)).toBe(2);
  expect(hunterCount(10, 9)).toBe(9);
  expect(hunterCount(1, 4)).toBe(1);
});

it("picks volunteers first, then fills the remaining seekers by lot", () => {
  const seats = lobbySeats([
    { id: "a", name: "a" },
    { id: "b", name: "b" },
    { id: "c", name: "c" },
    { id: "d", name: "d" },
  ]);
  seats.forEach((seat) => ((seat.x = 0), (seat.z = 0)));
  seats[2].x = seats[2].z = 3;
  const ids = chooseHunters(seats, 0, () => 0, 2);
  expect(ids[0]).toBe("c");
  expect(ids).toHaveLength(2);
  expect(new Set(ids).size).toBe(2);
});

it("runs several seekers, each with an own camera and cooldown", () => {
  const s = start(6, { mode: "double" });
  expect(s.eyes).toHaveLength(2);
  expect(s.dolls).toHaveLength(4);
  const [a, b] = s.eyes.map((e) => e.id);
  const lead = rules.getPlayerView(s, a);
  expect(lead.seekers).toEqual([a, b]);
  expect(lead.seeker).toBe(a);
  expect(lead.others.map((o) => o.id)).toEqual([b]);
  const second = rules.getPlayerView(s, b);
  expect(second.seeker).toBe(b);
  expect(second.others.map((o) => o.id)).toEqual([a]);
  const hider = rules.getPlayerView(s, s.dolls[0].id);
  expect(hider.seeker).toBe(a);
  expect(hider.others).toHaveLength(1);
  // Seekers steer independently.
  rules.apply(s, a, { type: "move", dx: 0, dz: 0, yaw: 1, pitch: 0.2 }, 0);
  rules.apply(s, b, { type: "move", dx: 0, dz: 0, yaw: -1, pitch: 0 }, 0);
  expect(s.eyes[0].yaw).toBe(1);
  expect(s.eyes[1].yaw).toBe(-1);
  rules.apply(s, a, shot(1, 0.2), 0);
  expect(s.eyes[0].cool).toBeGreaterThan(0);
  expect(s.eyes[1].cool).toBe(0);
});

it("standard mode removes a caught hider and seekers win when all are found", () => {
  const s = start(3);
  const [seeker] = s.eyes;
  expect(rules.apply(s, seeker.id, shot(-0.181, -0.171), 0)).toBe(true);
  expect(s.hits).toBe(1);
  expect(s.dolls[0].caught).toBe(true);
  expect(s.eyes).toHaveLength(1);
  expect(rules.getPlayerView(s, s.dolls[0].id).seeker).toBe(seeker.id);
});

it("Increasing Oni turns a caught hider into a moving, shooting seeker", () => {
  const s = start(3, { mode: "oni" });
  const seeker = s.eyes[0];
  const caught = s.dolls[0];
  expect(rules.apply(s, seeker.id, shot(-0.181, -0.171), 0)).toBe(true);
  expect(caught.caught).toBe(true);
  expect(s.eyes.map((e) => e.id)).toEqual([seeker.id, caught.id]);
  expect(s.phase).toBe("seek");
  const view = rules.getPlayerView(s, caught.id);
  expect(view.seeker).toBe(caught.id);
  expect(view.seekers).toContain(caught.id);
  // The new seeker can steer and is no longer treated as a moving hider.
  expect(
    rules.apply(s, caught.id, { type: "move", dx: 1, dz: 0, yaw: 0.3, pitch: 0 }, 0),
  ).toBe(true);
  const before = s.eyes[1].x;
  rules.step(s, 0.2, 0);
  expect(s.eyes[1].x).not.toBe(before);
  expect(s.eyes[1].yaw).toBe(0.3);
  expect(rules.apply(s, caught.id, { type: "paint", skin: caught.skin, seq: 9 }, 999)).toBe(false);
  // Finishing the last hider ends the round in favour of the whole seeker team.
  s.eyes[1].cool = 0;
  const last = s.dolls[1];
  last.caught = true;
  s.hits = 2;
  s.time = 0;
  rules.step(s, 0.1, 0);
  rules.step(s, 30, 0);
  rules.step(s, 30, 0);
  expect(s.phase).toBe("end");
  const ranks = new Map(
    rules.getResult(s)!.standings.map((p) => [p.playerId, p.rank]),
  );
  expect(ranks.get(seeker.id)).toBe(1);
  expect(ranks.get(caught.id)).toBe(1);
  expect(ranks.get(last.id)).toBe(2);
});

it("pays more nerve points when the seeker looks squarely at a hider", () => {
  const score = (yaw: number) => {
    const s = start(2);
    const hider = s.dolls[0];
    const seeker = s.eyes[0];
    const aim = Math.atan2(hider.x - seeker.x, -(hider.z - seeker.z));
    seeker.yaw = aim + yaw;
    seeker.pitch = -0.171;
    for (let i = 0; i < 60; i++) {
      rules.apply(s, seeker.id, { type: "move", dx: 0, dz: 0, yaw: aim + yaw, pitch: -0.171 }, 0);
      rules.step(s, 1 / 60, 0);
    }
    return hider.points;
  };
  const centred = score(0),
    edge = score(0.75),
    away = score(Math.PI);
  expect(centred).toBeGreaterThan(edge);
  expect(edge).toBeGreaterThan(0);
  expect(away).toBe(0);
});

it("shares live scores with hiders but hides them from seekers until the reveal", () => {
  const s = start(3);
  expect(s.phase).toBe("seek");
  for (const d of s.dolls) d.points = 12.6;
  const seeker = s.eyes[0].id;
  const hider = s.dolls[0].id;
  expect(rules.getPlayerView(s, hider).dolls.map((d) => d.points)).toEqual([12, 12]);
  expect(rules.getPlayerView(s, seeker).dolls.map((d) => d.points)).toEqual([0, 0]);
});

it("keeps a seeker prone when their input goes stale", () => {
  const s = start(3);
  expect(s.phase).toBe("seek");
  const id = s.eyes[0].id;
  rules.apply(s, id, { type: "move", dx: 0, dz: 0, jump: false, prone: true, run: false, crouch: false, third: true, yaw: 0, pitch: 0 }, 0);
  rules.step(s, 0.05, 0);
  expect(s.eyes[0].prone).toBe(true);
  // No packets for a while (a slow frame or a laggy link).
  for (let i = 0; i < 10; i++) rules.step(s, 0.1, 0);
  expect(s.eyes[0].prone).toBe(true);
});

it("keeps hunter body facing movement direction instead of mouse camera yaw, and snaps toward aim when firing", () => {
  const s = start(3);
  const id = s.eyes[0].id;
  // Rotating camera yaw without moving does not spin the hunter's body facing.
  rules.apply(
    s,
    id,
    { type: "move", dx: 0, dz: 0, yaw: 1.9, pitch: 0.1, third: true },
    0,
  );
  rules.step(s, 0.1, 0);
  expect(s.eyes[0].yaw).toBeCloseTo(1.9);
  expect(s.eyes[0].facing).toBeCloseTo(0);
  // Moving with WASD turns hunter body facing to match movement direction (+x => +PI/2).
  rules.apply(
    s,
    id,
    { type: "move", dx: 1, dz: 0, yaw: 1.9, pitch: 0.1, third: true },
    0,
  );
  rules.step(s, 0.1, 0);
  expect(s.eyes[0].facing).toBeCloseTo(Math.PI / 2);
  // Rotating mouse again while stopped preserves the last movement facing.
  rules.apply(
    s,
    id,
    { type: "move", dx: 0, dz: 0, yaw: -1.2, pitch: 0, third: true },
    0,
  );
  rules.step(s, 0.1, 0);
  expect(s.eyes[0].yaw).toBeCloseTo(-1.2);
  expect(s.eyes[0].facing).toBeCloseTo(Math.PI / 2);
  // Firing snaps hunter body facing to aim direction.
  rules.apply(s, id, shot(-1.2, 0), 0);
  expect(s.eyes[0].facing).toBeCloseTo(-1.2);
});

it("lets players preview poses in the lobby via stance actions", () => {
  const s = rules.create({
    matchId: "lobby-pose",
    players: [{ seat: 0, id: "p1", name: "Tester" }],
    settings: { round: 0, hide: 90, seek: 120 },
    random: () => 0.5,
  });
  expect(s.phase).toBe("lobby");
  expect(rules.apply(s, "p1", { type: "stance", pose: 5 }, 0)).toBe(true);
  expect(rules.getPlayerView(s, "p1").lobby[0].pose).toBe(5);
});
