import { lobbySeconds, portalSeconds } from "./lobby";
import { expect, it } from "vitest";
import { rules, reconcile } from "./rules";
import { blank, uniform } from "./paint/skin";
import { fits } from "./doll";
import { target, visible } from "./sight";
function start(n: number, round = 0) {
  const players = Array.from({ length: n }, (_, seat) => ({
    seat,
    id: String(seat),
    name: "N" + seat,
  }));
  const s = rules.create({
    matchId: "a",
    players,
    settings: { round, hide: 90, seek: 120 },
    random: () => 0.45,
  });
  rules.step(s, lobbySeconds, 0);
  rules.step(s, portalSeconds, 0);
  return s;
}
function ready(s: ReturnType<typeof start>) {
  for (const p of s.players) rules.apply(s, p.id, { type: "ready" }, 0);
  rules.step(s, 0.05, 0);
}
function sync(s: ReturnType<typeof start>) {
  for (const p of s.players)
    for (const d of s.dolls) {
      const packet = rules.getPlayerView(s, p.id).update!;
      expect(packet.skin).toBe(d.skin);
      rules.apply(
        s,
        p.id,
        { type: "received", id: packet.id, seq: packet.seq },
        0,
      );
    }
  rules.step(s, 0.05, 0);
  expect(s.phase).toBe("seek");
}
it.each([2, 4, 6])(
  "runs ten rounds for %i players with individual skin queues",
  (n) => {
    for (let round = 0; round < 10; round++) {
      const s = start(n, round);
      expect(s.seeker).toBe(String(round % n));
      for (const d of s.dolls) {
        expect(fits(d, s.dolls)).toBe(true);
        expect(
          rules.apply(
            s,
            d.id,
            { type: "paint", skin: uniform(+d.id + 1), seq: 1 },
            0,
          ),
        ).toBe(true);
        expect(
          rules.apply(s, d.id, { type: "paint", skin: blank, seq: 1 }, 100),
        ).toBe(false);
      }
      const secret = rules.getPlayerView(s, s.seeker);
      expect(secret.dolls).toHaveLength(0);
      expect(secret.update).toBeUndefined();
      ready(s);
      sync(s);
      expect(rules.getPlayerView(s, s.seeker).update).toBeUndefined();
      expect(rules.apply(s, s.dolls[0].id, { type: "pose" }, 0)).toBe(false);
      rules.step(s, 121, 0);
      expect(s.phase).toBe("reveal");
      ready(s);
      expect(
        rules.getResult(s)?.standings.find((p) => p.playerId === s.seeker)
          ?.rank,
      ).toBe(2);
    }
  },
);
it("keeps hiders mobile after the hiding timer ends", () => {
  const s = start(2);
  ready(s);
  sync(s);
  const hider = s.dolls.find((d) => d.id !== s.seeker)!;
  const before = { x: hider.x, z: hider.z };
  expect(
    rules.apply(
      s,
      hider.id,
      { type: "move", dx: 1, dz: 0, yaw: 0, pitch: 0 },
      0,
    ),
  ).toBe(true);
  rules.step(s, 0.2, 0);
  expect(Math.hypot(hider.x - before.x, hider.z - before.z)).toBeGreaterThan(0);
  expect(
    rules.apply(s, hider.id, { type: "paint", skin: uniform(7), seq: 1 }, 100),
  ).toBe(true);
});
it("checks a miss, cooldown, line of sight, score and final hit", () => {
  const s = start(2);
  ready(s);
  sync(s);
  const a = {
    type: "fire" as const,
    yaw: Math.PI,
    pitch: -0.171,
    dx: 0,
    dz: 0,
  };
  rules.apply(s, "0", a, 0);
  a.yaw = -0.181;
  a.pitch = -0.171;
  expect(rules.apply(s, "0", a, 0)).toBe(false);
  s.eye.yaw = a.yaw;
  for (let i = 0; i < 160; i++) rules.step(s, 1 / 60, i * 16);
  expect(s.dolls[0].points).toBeGreaterThan(0);
  expect(rules.apply(s, "0", a, 0)).toBe(true);
  expect(s.phase).toBe("reveal");
  expect(s.hits).toBe(1);
  expect(rules.getPlayerView(s, "1").dolls[0].mark).toMatchObject({
    yaw: a.yaw,
    pitch: a.pitch,
  });
  expect(s.shots).toBe(2);
});
it("cannot shoot or score through the mansion hall partition", () => {
  const s = start(2),
    e = { x: 0, z: -7, yaw: Math.PI, pitch: 0 };
  expect(target(e, s.dolls)).toBeUndefined();
  expect(visible(e, s.dolls[0], s.dolls)).toBe(false);
});
it("switches roles during practice and keeps the authored skin", () => {
  const s = start(1);
  rules.apply(s, "0", { type: "paint", skin: uniform(7), seq: 3 }, 0);
  ready(s);
  expect(s.dolls).toHaveLength(3);
  sync(s);
  expect(s.dolls[0].skin).toBe(uniform(7));
  const x = s.dolls[0].x;
  rules.apply(s, "0", { type: "move", dx: 1, dz: 0, yaw: 0, pitch: 0 }, 0);
  rules.step(s, 1 / 60, 0);
  expect(s.eye.x).toBeGreaterThan(0);
  expect(s.dolls[0].x).toBe(x);
});
it("rejects invalid data and continues when a sync acknowledgement is late", () => {
  expect(
    rules.parseAction({
      type: "paint",
      seq: 1,
      skin: "x".repeat(blank.length),
    }),
  ).toBeNull();
  expect(
    rules.parseAction({ type: "move", yaw: NaN, pitch: -0.171, dx: 0, dz: 1 }),
  ).toBeNull();
  const s = start(3);
  reconcile(s, s.players.slice(1));
  expect(rules.getResult(s)?.outcome).toBe("aborted");
  const slow = start(2);
  ready(slow);
  rules.step(slow, 13, 0);
  expect(slow.phase).toBe("seek");
  expect(rules.getResult(slow)).toBeNull();
});

it("accepts every wheel slot and keeps the same turn in the player view", () => {
  const s = start(2);
  for (let pose = 0; pose <= 24; pose++) {
    const a = rules.parseAction({ type: "stance", pose })!;
    expect(a).not.toBeNull();
    expect(rules.apply(s, "1", a, 0)).toBe(true);
    expect(rules.getPlayerView(s, "1").dolls[0].pose).toBe(pose);
  }
  expect(rules.parseAction({ type: "stance", pose: 25 })).toBeNull();
  expect(rules.apply(s, "1", { type: "face", turn: 0.75 }, 1)).toBe(true);
  expect(rules.getPlayerView(s, "1").dolls[0].turn).toBe(0.75);
});
