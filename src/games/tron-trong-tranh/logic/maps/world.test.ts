import { it, expect } from "vitest";
import { maps, type MapId } from "./catalog";
import { areaHint, practiceSpots } from "./locations";
import { world, wall } from "./world";
import { settings } from "../settings";
import { rules } from "../rules";
import { lobbySeconds, portalSeconds } from "../lobby";
import { fits } from "../doll";
import { movePlayer } from "../movement";
import { target } from "../sight";
import { panels } from "./gallery";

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
it("keeps saved games with missing or invalid maps in the school", () => {
  expect(settings({ map: "constructor" }).map).toBe("school");
  expect(settings({ hide: 120 })).toMatchObject({ hide: 120, map: "school" });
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
  if (value !== "school")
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
it("uses the painted faces for movement and occlusion on both sides", () => {
  const s = start("gallery", 1);
  const d = s.dolls[0];
  for (const [x, z] of panels)
    for (const dir of [-1, 1]) {
      Object.assign(d, { x, z: z - dir * 1.26 });
      for (let i = 0; i < 40; i++)
        movePlayer(
          d,
          { dx: 0, dz: dir, jump: false, crouch: false, run: false, ttl: 1 },
          [],
          s.eye,
          1 / 60,
        );
      const gap = wall(
        { x, y: 0.55, z: d.z },
        { x: 0, y: 0, z: dir },
        0,
        "gallery",
      );
      expect(gap).toBeLessThan(0.28);
      expect(gap).toBeGreaterThan(0.04);
      expect(fits(d, [])).toBe(true);
      expect(
        target({ ...s.eye, x, z: z + dir, yaw: 0, third: false }, [d], {
          x: 0,
          y: -0.42,
          z: -dir,
        }),
      ).toBeUndefined();
    }
});
it("isolates maps even when two matches run concurrently", () => {
  const origin = { x: 0, y: 1, z: -4.2 },
    dir = { x: 0, y: 0, z: -1 };
  expect(wall(origin, dir, 0, "gallery")).toBeCloseTo(3.68);
  expect(wall(origin, dir, 0, "school")).toBeLessThan(1);
  expect(world("gallery")).not.toBe(world("school"));
  expect(wall(origin, dir, 0, "gallery")).toBeCloseTo(3.68);
});
