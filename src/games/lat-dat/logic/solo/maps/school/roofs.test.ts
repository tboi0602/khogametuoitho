import * as T from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { initPhysics, RAPIER } from "../../../physics";
import { v3 } from "../../../math";
import { createSchoolPhysics } from "../../hide-seek/physics-world";
import { fittings } from "./fittings";
import {
  canteen,
  depth,
  entrance,
  facade,
  guardhouse,
  left,
  main,
  parkingBays,
  point,
  rear,
  roomsOf,
  shelter,
  storey,
  wingBack,
} from "./plan";
import { campusRoofs, roofQuaternion } from "./roofs";
import { structures } from "./structures";
import { walkSpace } from "./walk";
import { students, teachers } from "./washrooms";

describe("campus roofs & anti-clipping camera", () => {
  beforeAll(async () => {
    await initPhysics();
  });

  it("matches Three.js YXZ Euler quaternion for every roof orientation", () => {
    for (const turn of [0, 1, 2, 3]) {
      const yaw = (turn * Math.PI) / 2;
      for (const [tilt, roll] of [
        [0.264, 0],
        [-0.264, 0],
        [0.325, 0],
        [0, 0.24],
        [0, -0.24],
      ]) {
        const ours = roofQuaternion(yaw, tilt, roll);
        const three = new T.Quaternion().setFromEuler(new T.Euler(tilt, yaw, roll, "YXZ"));
        const dot = Math.abs(ours.x * three.x + ours.y * three.y + ours.z * three.z + ours.w * three.w);
        expect(dot).toBeCloseTo(1, 5);
      }
    }
  });

  it("gives every roof across the campus a solid Rapier3D collider (no falling through roofs)", () => {
    const parts = structures();
    const props = fittings();
    const space = walkSpace(parts, props);
    const { world } = createSchoolPhysics(parts, props, space.panels);
    try {
      // Populate Rapier3D's broadphase query BVH before raycasting.
      world.step();
      const roofs = campusRoofs();
      expect(roofs.length).toBeGreaterThanOrEqual(36);

      // Probe straight down onto EVERY major building, eave, shelter, canteen, washroom, guardhouse, and bike shed roof.
      const probes: { name: string; x: number; z: number; startY?: number; minY: number; maxY: number }[] = [
        { name: "Dãy chính (mái ngói lầu 1)", ...point(main, 4, 1.5), minY: 9.0, maxY: 11.0 },
        { name: "Dãy chính (mái hiên tầng trệt)", ...point(main, 12, 4.92), startY: 6.5, minY: 4.1, maxY: 4.8 },
        { name: "Dãy trái (mái ngói)", ...point(left, 0, 1.0), minY: 5.0, maxY: 6.6 },
        { name: "Dãy cuối (mái ngói)", ...point(rear, 0, 1.0), minY: 4.8, maxY: 6.4 },
        { name: "Mái che lối đi", ...point(shelter, 0, 1.5), minY: 3.1, maxY: 4.0 },
        { name: "Nhà bảo vệ", ...point(guardhouse, 0, 0.8), minY: 4.0, maxY: 5.5 },
        { name: "Căn tin (mái lá)", ...point(canteen, 0, 1.6), minY: 3.7, maxY: 5.5 },
        { name: "WC học sinh", ...point(students, 0, 2.0), minY: 3.3, maxY: 4.4 },
        { name: "WC giáo viên", ...point(teachers, 0, 0.8), minY: 3.4, maxY: 4.4 },
        { name: "Nhà xe học sinh", ...point(parkingBays[0], 0, 1.5), minY: 2.9, maxY: 3.8 },
        { name: "Mái sảnh chính", ...point(main, 0, depth / 2 + entrance.projection * 0.5), minY: 4.2, maxY: 4.6 },
      ];

      for (const p of probes) {
        const startY = p.startY ?? 14;
        const hit = world.castRay(new RAPIER.Ray(v3(p.x, startY, p.z), v3(0, -1, 0)), startY, true);
        expect(hit, `${p.name} should have a solid roof`).not.toBeNull();
        const hitY = startY - hit!.timeOfImpact;
        expect(hitY, `${p.name} hitY=${hitY.toFixed(2)}`).toBeGreaterThanOrEqual(p.minY);
        expect(hitY, `${p.name} hitY=${hitY.toFixed(2)}`).toBeLessThanOrEqual(p.maxY);
      }
    } finally {
      world.free();
    }
  });

  it("blocks upward camera rays at ceilings/roofs and prevents wall X-ray clipping when close to walls", () => {
    const parts = structures();
    const props = fittings();
    const space = walkSpace(parts, props);

    // 1. Inside a 1-story classroom on `left` wing: moving camera upward must stop BELOW the ceiling (never poke through roof!).
    const classA = roomsOf(left).find((r) => r.purpose === "class")!;
    const roomCenter = { x: classA.x, y: classA.y + 1.3, z: classA.z };
    const ceilingY = classA.y + storey - 0.12;
    const upDist = space.cameraDistance(roomCenter, { x: 0, y: 1, z: 0 }, 4.15);
    expect(roomCenter.y + upDist).toBeLessThan(ceilingY);

    // 2. Inside a top-floor classroom on `main` wing: diagonal high camera must stop below ceiling.
    const class1 = roomsOf(main).find((r) => r.floor === 1)!;
    const upperCenter = { x: class1.x, y: class1.y + 1.3, z: class1.z };
    const upperCeilY = class1.y + storey - 0.12;
    const diagUp = { x: 0, y: Math.SQRT1_2, z: Math.SQRT1_2 };
    const diagDist = space.cameraDistance(upperCenter, diagUp, 4.15);
    expect(upperCenter.y + diagUp.y * diagDist).toBeLessThan(upperCeilY);

    // 3. Standing right beside the rear classroom wall (0.16m inside):
    //    - Looking away from wall (camera moving toward wall) stops immediately without penetrating wall!
    //    - Looking toward wall (camera moving into open room) still gets full open-room boom!
    const backZ = wingBack("rear");
    const rearRoom = roomsOf(rear)[0];
    const nearWall = point(rearRoom, 0, backZ + 0.26); // 0.16m from inner wall surface (wall half-thickness = 0.10)
    const wallCenterZ = point(rearRoom, 0, backZ).z;
    const anchor = { x: nearWall.x, y: rearRoom.y + 1.3, z: nearWall.z };

    // Ray toward wall (-Z in rear wing where turn=0) must be clamped strictly inside the room!
    const intoWall = space.cameraDistance(anchor, { x: 0, y: 0, z: -1 }, 4.15);
    expect(anchor.z - intoWall).toBeGreaterThan(wallCenterZ + 0.1);

    // Ray into open room (+Z) must NOT falsely clamp to 0!
    const intoRoom = space.cameraDistance(anchor, { x: 0, y: 0, z: 1 }, 4.15);
    expect(intoRoom).toBeGreaterThan(2.5);

    // Even if desired camera position tries to cross through the wall, safeCameraPoint keeps it >= 0.15m inside the room.
    const clamped = space.safeCameraPoint(anchor, { x: anchor.x, y: anchor.y, z: wallCenterZ - 1.5 });
    expect(clamped.z).toBeGreaterThan(wallCenterZ + 0.2);

    // 4. Inside student washroom: upward camera stops below the washroom ceiling!
    const wcPoint = { x: students.x - 2, y: 1.3, z: students.z };
    const wcUp = space.cameraDistance(wcPoint, { x: 0, y: 1, z: 0 }, 4.15);
    expect(wcPoint.y + wcUp).toBeLessThan(3.15);

    // 5. Standing inside the classroom facing corridor wall (facade), camera cannot pass through ceiling or wall.
    const corrWall = point(rearRoom, 0, facade).z;
    const clampedFront = space.safeCameraPoint(anchor, { x: anchor.x, y: anchor.y, z: corrWall + 2.0 });
    expect(clampedFront.z).toBeLessThan(corrWall - 0.15);
  });
});
