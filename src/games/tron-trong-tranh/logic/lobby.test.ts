import { expect, it, vi } from "vitest";
import { rules, reconcile } from "./rules";
import { inZone, portalSeconds } from "./lobby";
function create(n = 3, random = () => 0.55) {
  return rules.create({
    players: Array.from({ length: n }, (_, seat) => ({
      id: String(seat),
      seat,
      name: "Bạn " + seat,
    })),
    settings: { round: 0, hide: 60, seek: 90 },
    matchId: "test",
    random,
  });
}
const walk = { type: "move" as const, dx: 0, dz: -1, yaw: 0, pitch: 0 };
it("locks roles at 10 seconds and waits for hiders, not the hunter", () => {
  const s = create();
  expect(s.time).toBe(10);
  expect(s.seeker).toBe("");
  for (let i = 0; i < 4; i++) {
    for (const id of ["0", "2"]) rules.apply(s, id, walk, 0);
    rules.step(s, 0.2, 0);
  }
  expect(s.lobby.map(inZone)).toEqual([true, false, true]);
  rules.step(s, 9.19, 0);
  expect(s.phase).toBe("lobby");
  rules.step(s, 0.01, 0);
  expect(s.phase).toBe("portal");
  expect(s.seeker).toBe("1");
  expect(rules.apply(s, "0", walk, 0)).toBe(false);
  expect(rules.apply(s, "0", { type: "ready" }, 0)).toBe(false);
  expect(rules.getPlayerView(s, "1").dolls).toHaveLength(0);
  rules.step(s, portalSeconds, 0);
  expect(s.time).toBe(60);
  expect(s.phase).toBe("hide");
  const hunter = rules.getPlayerView(s, "1");
  expect(hunter.lobby).toHaveLength(0);
  expect(hunter.dolls).toHaveLength(0);
  expect(hunter.update).toBeUndefined();
  expect(rules.apply(s, "1", { type: "ready" }, 0)).toBe(false);
  rules.apply(s, "0", { type: "ready" }, 0);
  rules.step(s, 0.2, 0);
  expect(s.phase).toBe("hide");
  rules.apply(s, "2", { type: "ready" }, 0);
  rules.step(s, 0.2, 0);
  expect(s.phase).toBe("sync");
});
it("draws one hunter exactly once when all players enter the pad", () => {
  const random = vi.fn(() => 0.96),
    s = create(6, random);
  for (const p of s.lobby) p.z = 0;
  for (let i = 0; i < 600; i++) rules.step(s, 1 / 60, 0);
  expect(s.phase).toBe("portal");
  for (const p of s.players)
    expect(rules.getPlayerView(s, p.id).seeker).toBe("5");
  expect(random).toHaveBeenCalledTimes(1);
  expect(s.dolls).toHaveLength(5);
});
it("uses the final position, bounds movement, and drops disconnected candidates", () => {
  const s = create();
  s.lobby[0].z = 0;
  s.lobby[1].z = 0;
  for (let j = 0; j < 10; j++) {
    rules.apply(s, "1", walk, 0);
    rules.step(s, 0.25, 0);
  }
  expect(Math.hypot(s.lobby[1].x, s.lobby[1].z)).toBeCloseTo(3.55);
  reconcile(s, s.players.slice(0, 2));
  rules.step(s, 7.5, 0);
  expect(s.seeker).toBe("1");
  expect(s.dolls.map((p) => p.id)).toEqual(["0"]);
  reconcile(s, s.players.slice(0, 1));
  expect(s.phase).toBe("end");
});
it("keeps the solo player as a painter after crossing", () => {
  const s = create(1);
  rules.step(s, 10, 0);
  rules.step(s, portalSeconds, 0);
  expect(rules.getPlayerView(s, "0").dolls[0].id).toBe("0");
});
