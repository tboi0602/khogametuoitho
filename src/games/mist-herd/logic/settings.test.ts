import { duration } from "./transformation";
import { expect, it } from "vitest";
import { settings, sizes } from "./settings";
import { rules } from "./rules";
import { herdCodec } from "./herd-codec";
import { fruit, obstacles, free, limit, inBounds } from "./forest";
import { moveCharacter } from "./character";
import { wading, stream } from "./water";
import { forage } from "./forest";
import { maps } from "./maps";
function start(n: number, raw: unknown = {}) {
  const players = Array.from({ length: n }, (_, seat) => ({
    name: String(seat),
    id: String(seat),
    seat,
  }));
  return rules.create({
    players,
    matchId: "m",
    settings: { config: settings(raw), soloDeer: false },
    random: () => 0,
  });
}
const action = {
  yaw: 0,
  forward: 0,
  side: 0,
  use: false,
  call: false,
  run: false,
};
it.each(sizes)("assigns the default roles and NPCs in a room of %i", (n) => {
  const s = start(n);
  expect(s.actors.filter((a) => a.hunter)).toHaveLength(1);
  expect(s.actors.filter((a) => a.target)).toHaveLength(n - 1);
  expect(s.actors.filter((a) => !a.target && !a.hunter)).toHaveLength(
    Math.min(100, n * 10 + 10),
  );
  const view = rules.getPlayerView(s, "1");
  const encoded = JSON.stringify(herdCodec.encode(view));
  expect(encoded.length).toBeLessThan(6000);
  expect(herdCodec.decode(JSON.parse(encoded))).toEqual(view);
});
it("honors multiple hunters, visibility, timers and the last living hunter", () => {
  const s = start(3, {
    rows: [{}, { hunters: 2, npc: 4 }],
    timers: { hide: 1, day: 10, night: 6 },
  });
  expect(s.actors.length).toBe(7);
  expect(rules.getPlayerView(s, "1").actors.length).toBe(2);
  for (let i = 0; i < 60; i++) rules.step(s, 1 / 60, 0);
  expect(s.hide).toBe(0);
  expect(s.time).toBe(10);
  rules.apply(s, "1", { ...action, draw: true, pitch: 0.2 }, 0);
  rules.apply(s, "0", { ...action, aim: true }, 0);
  const view = rules.getPlayerView(s, "2");
  expect(view.actors[0].action).toBe("look");
  expect(view.actors[1].action).toBe("draw");
  expect(view.actors[1].pitch).toBe(0.2);
  s.time = 0.01;
  rules.step(s, 0.02, 0);
  expect(s.time).toBe(6);
  for (let i = 0; i < Math.round(duration * 60); i++) rules.step(s, 1 / 60, 0);
  for (let i = 0; i < 2; i++) {
    const d = s.actors[2],
      h = s.actors[i];
    d.x = h.x;
    d.z = h.z;
    d.cool = 0;
    rules.apply(s, "2", { ...action, use: true }, 0);
    rules.step(s, 0.02, 0);
    expect(h.alive).toBe(false);
    expect(s.winner).toBe(i === 1 ? "herd" : null);
  }
});
it.each([0, 1, 2])(
  "adds the food portion at bush %i and starts its timer",
  (i) => {
    const s = start(2, { timers: { respawn: 19 } });
    s.hide = 0;
    const d = s.actors[1];
    Object.assign(d, { ...fruit[i], food: 10 });
    rules.apply(s, "1", { ...action, use: true }, 0);
    rules.step(s, 0.02, 0);
    expect(Math.ceil(d.food)).toBe(10 + [15, 30, 50][i]);
    expect(s.berries[i]).toBe(19);
  },
);
it("allows river crossings, food and the outer forest on all maps", () => {
  expect(limit).toBe(40);
  expect(wading({ x: 0, z: stream(0) })).toBe(false);
  expect(wading({ x: 8, z: stream(8) })).toBe(true);
  for (const { value } of maps) {
    expect(forage[value]).toHaveLength(fruit.length);
    expect(forage[value].every((p) => free(p, false, value))).toBe(true);
    expect(obstacles[value].some((p) => Math.abs(p.x) > 30)).toBe(true);
  }
});
it.each([48, 64, 80])("shares a %i-wide play area on every map", (mapSize) => {
  for (const { value: map } of maps) {
    const s = start(3, { mapSize, map });
    const edge = mapSize / 2;
    expect(s.actors.every((a) => inBounds(a, edge - 3))).toBe(true);
    rules.step(s, 1 / 60, 0);
    for (const id of ["0", "1"]) {
      const v = rules.getPlayerView(s, id);
      expect(herdCodec.decode(herdCodec.encode(v))?.edge).toBe(edge);
      expect(v.berries).toEqual(forage[map].map((p) => inBounds(p, edge)));
      expect(v.berries.some(Boolean)).toBe(true);
    }
  }
});
it("blocks both sprinting and dashing at the small map edge", () => {
  const s = start(2, { mapSize: 48 });
  for (const a of s.actors) {
    Object.assign(a, { x: 23.9, z: 0 });
    Object.assign(a.input, { yaw: Math.PI / 2, forward: 1, run: true, dash: a.target });
    moveCharacter(s, a, 0.2, false);
    expect(a.x).toBeLessThanOrEqual(24);
  }
});
it("bounds roster, duration and simulated group size", () => {
  expect(settings(null).mapSize).toBe(80);
  expect(settings({ mapSize: -1 }).mapSize).toBe(80);
  const c = settings({
    capacity: 50,
    practice: 0,
    rows: [{ hunters: 7, npc: -3 }],
    timers: { day: -1 },
  });
  expect(c.capacity).toBe(10);
  expect(c.practice).toBe(2);
  expect(c.rows[0]).toEqual({ hunters: 1, npc: 0 });
  expect(c.timers.day).toBe(10);
});
