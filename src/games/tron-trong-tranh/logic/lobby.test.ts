import { expect, it, vi } from "vitest";
import { rules, reconcile } from "./rules";
import { walkRadius, inZone, maxLobbyPlayers, portalSeconds } from "./lobby";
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
it("lets players reach both counters without passing through them", async () => {
  const { stations, nearbyStation, moveInLobby, lobbySeats } = await import(
    "./lobby"
  );
  for (const [i, desk] of stations.entries()) {
    const [p] = lobbySeats([{ id: "a", name: "a" }]);
    expect(nearbyStation(p)).toBeNull();
    const move = (dx: number, dz: number) =>
      moveInLobby(
        p,
        { dx, dz, run: true, ttl: 1, jump: false, crouch: false },
        1 / 60,
      );
    for (let step = 0; step < 56; step++) move(Math.sign(desk.x), 0);
    for (let step = 0; step < 90; step++) move(0, -1);
    expect(nearbyStation(p)).toBe(i === 0 ? "settings" : "paint");
    expect(p.z - desk.z).toBeGreaterThan(desk.d / 2);
  }
});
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
  expect(hunter.lobby.map(p => p.id)).toEqual(["1"]);
  expect(rules.apply(s, "1", walk, 0)).toBe(true);
  rules.step(s, 0.1, 0);
  expect(s.lobby[0].z).toBeLessThan(hunter.lobby[0].z);
  expect(rules.apply(s, "1", { type: "paint", skin: "123456", seq: 1 }, 0)).toBe(true);
  expect(rules.getPlayerView(s, "1").preview?.id).toBe("1");
  expect(rules.getPlayerView(s, "0").lobby).toHaveLength(0);
  expect(rules.getPlayerView(s, "0").preview).toBeUndefined();
  expect(hunter.dolls).toHaveLength(0);
  expect(hunter.update).toBeUndefined();
  expect(rules.apply(s, "1", { type: "ready" }, 0)).toBe(false);
  rules.apply(s, "0", { type: "ready" }, 0);
  rules.step(s, 0.2, 0);
  expect(s.phase).toBe("hide");
  rules.apply(s, "2", { type: "ready" }, 0);
  rules.step(s, 0.2, 0);
  expect(s.phase).toBe("sync");
  rules.step(s, 12, 0);
  expect(s.phase).toBe("seek");
  for (const doll of s.dolls) {
    rules.apply(s, "0", { type: "received", id: doll.id, seq: doll.seq }, 0);
  }
  expect(rules.getPlayerView(s, "0").preview).toMatchObject({ id: "1", skin: "123456" });
  expect(rules.apply(s, "0", { type: "received", id: "1", seq: 1 }, 0)).toBe(true);
  expect(rules.getPlayerView(s, "0").preview).toBeUndefined();
});
it("draws one hunter exactly once when all players enter the pad", () => {
  const random = vi.fn(() => 0.96),
    s = create(6, random);
  for (const p of s.lobby) {
    p.z = 0;
    p.x *= 0.5;
  }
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
  expect(Math.hypot(s.lobby[1].x, s.lobby[1].z)).toBeCloseTo(walkRadius);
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

it("places every hider slot on open ground for each map", async () => {
  const { maps } = await import("./maps/catalog");
  const { fits } = await import("./doll");
  for (const map of maps) {
    const players = Array.from({ length: maxLobbyPlayers }, (_, i) => ({
      id: "p" + i,
      name: "P" + i,
      seat: i,
    }));
    const state = rules.create({
      players,
      settings: { round: 0, hide: 90, seek: 120, map: map.value },
      matchId: "spawn-" + map.value,
      random: () => 0,
    });
    rules.step(state, 10, 0);
    expect(state.dolls).toHaveLength(maxLobbyPlayers - 1);
    for (const d of state.dolls)
      expect(fits(d, state.dolls), map.value + " " + d.id + " x=" + d.x).toBe(
        true,
      );
  }
});

it("keeps players out of the station desk and out of each other on the deck", async () => {
  const { lobbySeats, lobbyStation, moveInLobby } = await import("./lobby");
  const [a, b] = lobbySeats([
    { id: "a", name: "a" },
    { id: "b", name: "b" },
  ]);
  Object.assign(a, { x: lobbyStation.x, z: lobbyStation.z + 1.2 });
  for (let i = 0; i < 60; i++)
    moveInLobby(
      a,
      { dx: 0, dz: -1, ttl: 1, jump: false, crouch: false, run: false },
      1 / 60,
      [a, b],
    );
  expect(a.z - lobbyStation.z).toBeGreaterThan(lobbyStation.d / 2);
  Object.assign(b, { x: 0, z: 2 });
  Object.assign(a, { x: -1, z: 2 });
  for (let i = 0; i < 60; i++)
    moveInLobby(
      a,
      { dx: 1, dz: 0, ttl: 1, jump: false, crouch: false, run: false },
      1 / 60,
      [a, b],
    );
  expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(0.47);
});
