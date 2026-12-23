import { describe, expect, it } from "vitest";
import { maps, type MapId } from "./catalog";
import { world, overlap, wall } from "./world";
import { mansionSize } from "./mansion";
import { farmSize, cowCutouts } from "./farm";
import { hotelSize, balloonPillars, penguinPlushies, suitePlushies, giantPenguin } from "./hotel";
import { sewerSize, neonLamps, cones } from "./sewer";
import { backroomsSize, coatRacks, roadSigns } from "./backrooms";
import { fits, parts, poses } from "../doll";
import { canStand, movePlayer, spawnMotion } from "../movement";
import { setStance } from "../stance";
import { cameraPadding } from "../sight";
import type { Doll } from "../rules";
import { blank } from "../paint/skin";

const mapBounds: Record<
  MapId,
  { left: number; right: number; front: number; back: number; height: number }
> = {
  mansion: mansionSize,
  farm: farmSize,
  hotel: hotelSize,
  sewer: sewerSize,
  backrooms: backroomsSize,
};

function makeDoll(
  mapId: MapId,
  x: number,
  z: number,
  y = 0,
  pose = 0,
  turn = 0,
  scale = 1,
): Doll {
  return {
    id: "tester",
    x,
    z,
    ...spawnMotion(mapId),
    y,
    pose,
    turn,
    scale,
    skin: blank,
    seq: 0,
    caught: false,
    points: 0,
    whistle: null,
    closest: Infinity,
    mark: null,
    peek: null,
  };
}

describe("Wall-collision & phasing regression suite across all 5 maps", () => {
  it.each(maps)(
    "has valid dimensions, unbroken outer shell perimeter and in-bounds GLB props in $value",
    ({ value: mapId }) => {
      const { left, right, front, back, height } = mapBounds[mapId];
      const w = world(mapId);
      const issues: string[] = [];

      for (const b of w.blocks) {
        if (!(b.w > 0 && b.h > 0 && b.d > 0)) {
          issues.push(`invalid size (${b.x},${b.y},${b.z}) ${b.w}x${b.h}x${b.d}`);
        }
      }

      // Every GLB prop's world-space collision box must sit strictly inside the outer shell
      for (const b of w.visuals) {
        if (!b.model) continue;
        if (
          b.x - b.w / 2 < left - 0.05 ||
          b.x + b.w / 2 > right + 0.05 ||
          b.z - b.d / 2 < front - 0.05 ||
          b.z + b.d / 2 > back + 0.05
        ) {
          issues.push(
            `GLB out of bounds: ${b.model} at (${b.x},${b.z}) ${b.w}x${b.d}`,
          );
        }
      }

      const probeY = [0.25, 1.0, 2.0, Math.min(3.2, height - 0.4), height - 0.3];
      for (const y of probeY) {
        for (let x = left + 0.25; x <= right - 0.25; x += 0.5) {
          for (const [label, z] of [
            ["front", front - 0.05],
            ["back", back + 0.05],
          ] as const) {
            const probe = { x, y, z, w: 0.2, h: 0.2, d: 0.2, color: 0 };
            if (!w.nearby(x, z).some((b) => b.y > 0 && overlap(probe, b))) {
              issues.push(`${mapId} outer ${label} gap at x=${x}, y=${y}`);
            }
          }
        }
        for (let z = front + 0.25; z <= back - 0.25; z += 0.5) {
          for (const [label, x] of [
            ["left", left - 0.05],
            ["right", right + 0.05],
          ] as const) {
            const probe = { x, y, z, w: 0.2, h: 0.2, d: 0.2, color: 0 };
            if (!w.nearby(x, z).some((b) => b.y > 0 && overlap(probe, b))) {
              issues.push(`${mapId} outer ${label} gap at z=${z}, y=${y}`);
            }
          }
        }
      }

      // Camera rays must never escape through any outer wall
      for (let x = left + 1; x < right - 1; x += 2) {
        expect(wall({ x, y: 1.4, z: front + 0.5 }, { x: 0, y: 0, z: -1 }, cameraPadding, mapId)).toBeLessThan(0.6);
        expect(wall({ x, y: 1.4, z: back - 0.5 }, { x: 0, y: 0, z: 1 }, cameraPadding, mapId)).toBeLessThan(0.6);
      }
      for (let z = front + 1; z < back - 1; z += 2) {
        expect(wall({ x: left + 0.5, y: 1.4, z }, { x: -1, y: 0, z: 0 }, cameraPadding, mapId)).toBeLessThan(0.6);
        expect(wall({ x: right - 0.5, y: 1.4, z }, { x: 1, y: 0, z: 0 }, cameraPadding, mapId)).toBeLessThan(0.6);
      }

      expect(issues).toEqual([]);
    },
  );

  it("seals upper ceiling attics and major visual obstacles across all 5 maps", () => {
    const solidAt = (mapId: MapId, x: number, y: number, z: number) => {
      const probe = { x, y, z, w: 0.22, h: 0.22, d: 0.22, color: 0 };
      return world(mapId)
        .nearby(x, z)
        .some((b) => b.y > 0 && overlap(probe, b));
    };

    // Mansion upper attic seals (Parlor z=-1, Library/Warehouse z=4, room dividers x=-8 & x=4) + Warehouse wheel
    expect(solidAt("mansion", 12, 4.8, -1)).toBe(true);
    expect(solidAt("mansion", 1, 4.0, 4)).toBe(true);
    expect(solidAt("mansion", 10, 4.1, 4)).toBe(true);
    expect(solidAt("mansion", -8, 4.1, 9)).toBe(true);
    expect(solidAt("mansion", 4, 4.45, 9)).toBe(true);
    expect(solidAt("mansion", 14.3, 0.8, 13.52)).toBe(true);

    // Hotel upper atrium seal at z=2.5 (prevents climbing onto south & wing ceilings), glass shower wall & balloon pillars
    for (const x of [-12, -4, 0, 4, 12]) {
      expect(solidAt("hotel", x, 5.2, 2.5)).toBe(true);
    }
    expect(solidAt("hotel", 12.2, 1.1, 13.5)).toBe(true);
    for (const [bx, bz, by] of balloonPillars) {
      expect(solidAt("hotel", bx, by + 1.0, bz)).toBe(true);
    }

    // Sewer curved pipes & rear-edge neon floor lamps
    expect(solidAt("sewer", -5.6, 1.0, 9.15)).toBe(true);
    expect(solidAt("sewer", 6.4, 1.0, 6.65)).toBe(true);
    expect(solidAt("sewer", 1.2, 1.0, -10.8)).toBe(true);
    for (const [lx, lz, ly] of neonLamps) {
      expect(solidAt("sewer", lx, ly + 0.8, lz)).toBe(true);
    }

    // Farm rotated cow cutouts (both wing tips!), full barn roof peak & behind-barn seal
    for (const [cx, cz, yaw] of cowCutouts) {
      expect(solidAt("farm", cx + Math.cos(yaw) * 0.65, 0.7, cz - Math.sin(yaw) * 0.65)).toBe(true);
      expect(solidAt("farm", cx - Math.cos(yaw) * 0.65, 0.7, cz + Math.sin(yaw) * 0.65)).toBe(true);
    }
    expect(solidAt("farm", 9.1, 7.2, -12.1)).toBe(true);
    expect(solidAt("farm", 14.88, 1.0, -10.0)).toBe(true);

    // Backrooms coat racks, road signs, full curved water slide & beach balls
    for (const [rx, rz] of coatRacks) {
      expect(solidAt("backrooms", rx, 0.9, rz)).toBe(true);
    }
    for (const [sx, sz] of roadSigns) {
      expect(solidAt("backrooms", sx, 0.9, sz)).toBe(true);
    }
    expect(solidAt("backrooms", -13.8, 1.1, 8.1)).toBe(true);
    expect(solidAt("backrooms", -13.8, 0.25, 10.45)).toBe(true);
    expect(solidAt("backrooms", -11.8, 0.3, 10.6)).toBe(true);
  });

  it.each(maps)(
    "blocks sprinting, jumping, climbing, turning and pose-swapping through EVERY solid wall in $value",
    ({ value: mapId }) => {
      const { left, right, front, back } = mapBounds[mapId];
      const w = world(mapId);
      const wallBlocks = w.blocks.filter(
        (b) =>
          b.y > 0 &&
          b.h >= 1.5 &&
          b.y - b.h / 2 < 0.25 &&
          ((b.w <= 0.45 && b.d >= 1.0) || (b.d <= 0.45 && b.w >= 1.0)),
      );

      const failures: string[] = [];

      for (const wb of wallBlocks) {
        const axis: "x" | "z" = wb.w <= 0.45 && wb.d >= 1.0 ? "x" : "z";
        const across: "x" | "z" = axis === "x" ? "z" : "x";
        const thick = axis === "x" ? wb.w : wb.d;
        const span = axis === "x" ? wb.d : wb.w;

        for (const side of [-1, 1] as const) {
          const wallCenter = wb[axis];
          const startPos = wallCenter + side * (thick / 2 + 0.45);
          const acrossPos = wb[across];
          const sx = axis === "x" ? startPos : acrossPos;
          const sz = axis === "z" ? startPos : acrossPos;

          if (sx <= left + 0.3 || sx >= right - 0.3 || sz <= front + 0.3 || sz >= back - 0.3) {
            continue;
          }

          // 1. Hunter (standing, crouching, prone) sprinting & jumping into wall (normal & large dt)
          for (const stance of ["stand", "crouch", "prone"] as const) {
            for (const dt of [1 / 60, 0.05] as const) {
              const h = {
                ...spawnMotion(mapId),
                x: sx,
                z: sz,
                yaw: 0,
                crouch: stance === "crouch",
                prone: stance === "prone",
              };
              if (!canStand(h)) continue;
              const dir = -side;
              for (let f = 0; f < 30; f++) {
                movePlayer(
                  h,
                  {
                    dx: axis === "x" ? dir : 0,
                    dz: axis === "z" ? dir : 0,
                    run: true,
                    jump: f % 12 === 0,
                    crouch: stance === "crouch",
                    prone: stance === "prone",
                    ttl: 1,
                  },
                  [],
                  [],
                  dt,
                );
                const crossed = side * (h[axis] - wallCenter) < 0;
                if (crossed && Math.abs(h[across] - wb[across]) < span / 2 - 0.25 && h.y < wb.y + wb.h / 2 - 0.1) {
                  failures.push(
                    `${mapId} hunter(${stance},dt=${dt}) phased ${axis}-wall (${wb.x.toFixed(2)},${wb.z.toFixed(2)}) -> (${h.x.toFixed(2)},${h.y.toFixed(2)},${h.z.toFixed(2)})`,
                  );
                  break;
                }
              }
            }
          }

          // 2. Hider across poses & normal + petit scales: sprint, jump/climb, turn & pose-swap
          for (const [pose, scale] of [
            [0, 1],
            [0, 0.5],
            [1, 1],
            [2, 1],
            [5, 1],
            [9, 1],
            [12, 1],
            [14, 1],
            [15, 0.5],
            [21, 1],
          ] as const) {
            const d = makeDoll(mapId, sx, sz, 0, pose, 0, scale);
            if (!fits(d, [])) continue;
            const dir = -side;
            for (let f = 0; f < 35; f++) {
              movePlayer(
                d,
                {
                  dx: axis === "x" ? dir : 0,
                  dz: axis === "z" ? dir : 0,
                  run: f < 20,
                  jump: f >= 20 && f < 30,
                  crouch: false,
                  ttl: 1,
                },
                [],
                [],
                1 / 60,
              );
              const crossed = side * (d[axis] - wallCenter) < 0;
              const straddled =
                parts(d).some((b) => side * (b[axis] - wallCenter) < 0) &&
                parts(d).some((b) => side * (b[axis] - wallCenter) > 0);
              if (
                (crossed || straddled) &&
                Math.abs(d[across] - wb[across]) < span / 2 - 0.25 &&
                d.y < wb.y + wb.h / 2 - 0.1
              ) {
                failures.push(
                  `${mapId} hider(pose=${pose},scale=${scale}) ${crossed ? "PHASED" : "STRADDLED"} ${axis}-wall (${wb.x.toFixed(2)},${wb.z.toFixed(2)}) -> (${d.x.toFixed(2)},${d.y.toFixed(2)},${d.z.toFixed(2)})`,
                );
                break;
              }
            }

            // Rapid pose-swapping while flush against / clinging to the wall
            if (Math.abs(d[across] - wb[across]) < span / 2 - 0.3 && side * (d[axis] - wallCenter) > 0) {
              for (let nextPose = 0; nextPose < poses.length; nextPose++) {
                setStance(d, [], nextPose, d.turn);
                const crossed = side * (d[axis] - wallCenter) < 0;
                const straddled =
                  parts(d).some((b) => side * (b[axis] - wallCenter) < 0) &&
                  parts(d).some((b) => side * (b[axis] - wallCenter) > 0);
                if (
                  (crossed || straddled) &&
                  Math.abs(d[across] - wb[across]) < span / 2 - 0.25 &&
                  d.y < wb.y + wb.h / 2 - 0.1
                ) {
                  failures.push(
                    `${mapId} setStance(${pose}->${nextPose},scale=${scale},climb=${d.climbing}) ${crossed ? "PHASED" : "STRADDLED"} ${axis}-wall (${wb.x.toFixed(2)},${wb.z.toFixed(2)})`,
                  );
                  break;
                }
              }
            }
          }
        }
      }

      expect(failures).toEqual([]);
    },
    15000,
  );

  it("allows climbing sculpted solid props (giant penguin, balloon pillars, curved sewer pipe) and keeps plushies/cones/lamps solid", () => {
    const solidAt = (mapId: MapId, x: number, y: number, z: number) => {
      const probe = { x, y, z, w: 0.16, h: 0.16, d: 0.16, color: 0 };
      return world(mapId)
        .nearby(x, z)
        .some((b) => b.y > 0 && overlap(probe, b));
    };

    // 1. All 14 Hotel penguin plushies (lobby + suite beds) are solid
    for (const [x, z, y, , , scale] of [...penguinPlushies, ...suitePlushies]) {
      expect(solidAt("hotel", x, y + 0.35 * scale, z)).toBe(true);
    }

    // 2. Giant Penguin circular pedestal diagonal 45-degree edge has no sink-in notch
    const diag = (giantPenguin.pedestalR - 0.08) * Math.SQRT1_2;
    expect(solidAt("hotel", giantPenguin.x + diag, 0.3, giantPenguin.z + diag)).toBe(true);
    expect(solidAt("hotel", giantPenguin.x - diag, 0.3, giantPenguin.z - diag)).toBe(true);

    // 3. All 5 Sewer traffic cones and all 4 wide purple neon lamp shades are solid
    for (const [cx, cz] of cones) {
      expect(solidAt("sewer", cx, 0.25, cz)).toBe(true);
    }
    for (const [lx, lz, ly] of neonLamps) {
      expect(solidAt("sewer", lx + 0.3, ly + 1.6, lz)).toBe(true);
    }

    // 4. Climbing onto Giant Penguin, Balloon Pillar (hotel) and Curved Brown Sewer Pipe (sewer)
    const climbTests: Array<[MapId, number, number, number, number, number]> = [
      ["hotel", giantPenguin.x, giantPenguin.z + 1.45, giantPenguin.pedestalH, 0, -1],
      ["hotel", balloonPillars[2][0], balloonPillars[2][1] + 0.72, 0, 0, -1],
      ["sewer", 1.2, -9.95, 0, 0, -1],
    ];
    for (const [mapId, x, z, y, dx, dz] of climbTests) {
      const d = makeDoll(mapId, x, z, y);
      for (let i = 0; i < 45; i++) {
        movePlayer(
          d,
          { dx, dz, run: false, jump: true, crouch: false, ttl: 1 },
          [],
          [],
          1 / 60,
        );
      }
      expect(d.climbing, `climb ${mapId} at (${x},${z})`).toBe(true);
      expect(d.y, `lifted ${mapId} at (${x},${z})`).toBeGreaterThan(y + 0.6);
    }

    // 5. Hotel staircase-to-wing-wall lane is cleanly traversable by a standing Hunter (no column pinch!)
    for (const side of [-1, 1] as const) {
      const h = { ...spawnMotion("hotel"), x: side * 8.1, z: -8.2, yaw: 0 };
      expect(canStand(h)).toBe(true);
      for (let i = 0; i < 160; i++) {
        movePlayer(
          h,
          { dx: 0, dz: -1, run: false, jump: false, crouch: false, ttl: 1 },
          [],
          [],
          1 / 60,
        );
      }
      expect(h.z).toBeLessThan(-15.0);
    }
  });

  it("glides past protruding wall trims/caps while climbing and keeps farm/backrooms/mansion props solid", () => {
    const solidAt = (mapId: MapId, x: number, y: number, z: number) => {
      const probe = { x, y, z, w: 0.16, h: 0.16, d: 0.16, color: 0 };
      return world(mapId)
        .nearby(x, z)
        .some((b) => b.y > 0 && overlap(probe, b));
    };

    // 1. Climbing Mansion lineup wall (z = -5.1, height 3.1 m) glides cleanly past its 7 cm protruding top cap!
    const climber = makeDoll("mansion", 0, -4.65, 0);
    let maxY = 0;
    for (let i = 0; i < 150; i++) {
      movePlayer(
        climber,
        { dx: 0, dz: -1, run: false, jump: true, crouch: false, ttl: 1 },
        [],
        [],
        1 / 60,
      );
      if (climber.y > maxY) maxY = climber.y;
    }
    expect(maxY).toBeGreaterThan(3.24);
    expect(climber.z).toBeLessThan(-5.2);

    // 1b. Climbing Farm's corrugated grain silo glides smoothly past its 14 cm conical roof eave!
    const siloClimber = makeDoll("farm", -12.8, -12.75, 3.4);
    let siloMaxY = 0;
    for (let i = 0; i < 160; i++) {
      movePlayer(
        siloClimber,
        { dx: 0, dz: -1, run: false, jump: true, crouch: false, ttl: 1 },
        [],
        [],
        1 / 60,
      );
      if (siloClimber.y > siloMaxY) siloMaxY = siloClimber.y;
    }
    expect(siloMaxY).toBeGreaterThan(5.35);

    // 2. Farm EXIT doors, conical silo roof, HVAC duct, hot-air balloon & gambrel roof slope are solid
    expect(solidAt("farm", 14.88, 1.2, -2.5)).toBe(true);
    expect(solidAt("farm", -14.88, 1.2, -11.5)).toBe(true);
    expect(solidAt("farm", -12.8, 6.0, -14.5)).toBe(true);
    expect(solidAt("farm", -4.5, 7.6, -16.45)).toBe(true);
    expect(solidAt("farm", 2.8, 4.5, -10.8)).toBe(true);
    // Exact gambrel roof knee (dx = 3.4 m from barn.x = 9.1 -> x = 5.7, y = 6.7 m) must be solid (no leg sinking!)
    expect(solidAt("farm", 5.7, 6.65, -12.1)).toBe(true);

    // 3. Backrooms inflatable pool rings & stepped water slide are solid
    expect(solidAt("backrooms", -8.6 + 0.52, 0.2, 13.8)).toBe(true);
    expect(solidAt("backrooms", -13.8, 1.25, 7.9)).toBe(true);

    // 4. Mansion corridor floor balloons & upper laundry clotheslines are solid
    expect(solidAt("mansion", 2.5, 0.2, 2.65)).toBe(true);
    expect(solidAt("mansion", -8.0, 5.75, 2.35)).toBe(true);

    // 5. Hotel Giant Penguin outstretched flippers & orange feet are solid (no clipping inside wings!)
    expect(solidAt("hotel", giantPenguin.x + 1.42, giantPenguin.pedestalH + 1.4, giantPenguin.z + 0.1)).toBe(true);
    expect(solidAt("hotel", giantPenguin.x - 1.42, giantPenguin.pedestalH + 1.4, giantPenguin.z + 0.1)).toBe(true);
    expect(solidAt("hotel", giantPenguin.x + 0.52, giantPenguin.pedestalH + 0.15, giantPenguin.z + 0.5)).toBe(true);

    // 6. Backrooms roadSign poles have tight collision (solid at pole center, zero excess gap 18 cm out!)
    expect(solidAt("backrooms", -9.6, 0.5, -1.6)).toBe(true);
    expect(solidAt("backrooms", -9.6 + 0.22, 0.5, -1.6)).toBe(false);
    // Upper sign disc itself remains solid
    expect(solidAt("backrooms", -9.6, 1.48, -1.6)).toBe(true);

    // 7. Changing pose while standing on a sloped/stepped roof updates bounds & settles cleanly (never hovers!)
    const roofer = makeDoll("farm", 9.1 - 4.0, -10.5, 6.48);
    roofer.pose = 8; // Lying horizontally across barn slope
    roofer.ground = true;
    expect(setStance(roofer, [], 0, 0)).toBe(true);
    expect(roofer.y).toBeLessThan(6.47);
    // Switching back from Standing to Lying also adapts smoothly without clipping
    expect(setStance(roofer, [], 8, 0)).toBe(true);
    expect(fits(roofer, [])).toBe(true);
  });
});
