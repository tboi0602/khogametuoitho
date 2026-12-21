import { it, expect } from "vitest";
import { maps, type MapId } from "./catalog";
import { areaHint, practiceSpots } from "./locations";
import { world, wall, overlap } from "./world";
import { settings } from "../settings";
import { rules } from "../rules";
import { lobbySeconds, portalSeconds } from "../lobby";
import { fits } from "../doll";
import { target } from "../sight";

function start(map: MapId, count: number) {
  const players = Array.from({ length: count }, (_, seat) => ({
    seat,
    id: String(seat),
    name: "N" + seat,
  }));
  const s = rules.create({
    players,
    settings: { ...settings({ map }), round: 0 },
    matchId: "maps",
    random: () => 0.52,
  });
  rules.step(s, lobbySeconds, 0);
  rules.step(s, portalSeconds, 0);
  return s;
}
it("keeps saved games with missing or invalid maps in the mansion", () => {
  expect(settings({ map: "constructor" }).map).toBe("mansion");
  expect(settings({ map: "school" }).map).toBe("mansion");
  expect(settings({ hide: 120 })).toMatchObject({ hide: 120, map: "mansion" });
});
it.each(maps)(
  "starts a full room in $value with clear spawn points",
  ({ value }) => {
    const s = start(value, 6);
    expect(s.dolls).toHaveLength(5);
    for (const p of s.players)
      expect(rules.getPlayerView(s, p.id).eye.mapId).toBe(value);
    for (const d of s.dolls) {
      expect(d.mapId).toBe(value);
      expect(fits(d, s.dolls), "spawn " + d.x).toBe(true);
    }
    expect(
      target({ ...s.eye, third: false }, s.dolls, { x: 1, y: -0.52, z: -2.73 }),
    ).toBeDefined();
  },
);
it.each(maps)("resolves solo hiding spots and hints in $value", ({ value }) => {
  const s = start(value, 1);
  rules.step(s, 90, 0);
  expect(s.dolls).toHaveLength(3);
  for (const d of s.dolls) {
    expect(fits(d, s.dolls)).toBe(true);
    expect(areaHint(value, d.x, d.z)).toBeTruthy();
  }
  for (const [id, x, z] of practiceSpots(value)) {
      expect(
        fits(
          {
            mapId: value,
            x,
            z,
            pose: id === "Bi" || id === "Kem" ? 1 : 0,
            turn: 0,
          },
          [],
        ),
        id,
      ).toBe(true);
    }
});
it("isolates maps even when two matches run concurrently", () => {
  const origin = { x: 0, y: 1.5, z: -6 },
    dir = { x: 0, y: 0, z: -1 };
  expect(wall(origin, dir, 0, "sewer")).toBeCloseTo(9);
  expect(wall(origin, dir, 0, "mansion")).toBeCloseTo(5.4);
  expect(world("sewer")).not.toBe(world("mansion"));
  expect(wall(origin, dir, 0, "sewer")).toBeCloseTo(9);
});

// Walk a seeker-sized box from spawn without jumping through waist-high cover.
it.each([
  ["mansion", 29, "Sân khấu"],
  ["farm", 30, "Vườn táo"],
  ["hotel", 18, "Sảnh băng"],
  ["sewer", 18, "Khu bồn lọc"],
  ["backrooms", 21, "Văn phòng lưu trữ"],
] as const)("has a walkable route to the new wing in %s", (map, end, hint) => {
  const layout = world(map);
  const queue = [{ x: 0, z: -1.5 }];
  const seen = new Set<number>();
  for (const { x, z } of queue) {
    if (z >= end && areaHint(map, x, z) === hint) return;
    for (const [dx, dz] of [[0, 0.5], [0.5, 0], [-0.5, 0], [0, -0.5]]) {
      const p = { x: x + dx, z: z + dz, y: 0.93, w: 0.58, d: 0.58, h: 1.7, color: 0 };
      const key = p.x * 2 + p.z * 256;
      if (seen.has(key) || Math.abs(p.x) > 18 || Math.abs(p.z) > 34) continue;
      seen.add(key);
      if (!layout.nearby(p.x, p.z).some(b => overlap(b, p))) queue.push(p);
    }
  }
  throw new Error("No route to " + hint);
});
