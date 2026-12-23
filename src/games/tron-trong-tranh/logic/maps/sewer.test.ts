import { expect, it } from "vitest";
import { movePlayer, spawnMotion } from "../movement";
import { fits } from "../doll";
import { areaHint } from "./locations";

it.each([16.6, -16.6])(
  "walks up and down the steel stairs at x=%f to the neon-purple steel grate lounge",
  (x) => {
    for (const hiding of [false, true]) {
      const p = {
        ...spawnMotion("sewer"),
        x,
        z: 13.85,
        yaw: 0,
        ...(hiding ? { pose: 0, turn: 0 } : {}),
      };
      const walk = (target: number) => {
        const dz = Math.sign(target - p.z);
        for (let i = 0; i < 240 && dz * (target - p.z) > 0.02375; i++) {
          movePlayer(
            p,
            { dx: 0, dz, ttl: 1, jump: false, run: false, crouch: false },
            [],
            [],
            1 / 60,
          );
        }
      };
      walk(19.76);
      expect(p.z).toBeCloseTo(19.76, 1);
      expect(p.y).toBeCloseTo(3.6, 2);
      expect(areaHint("sewer", p.x, p.z, p.y)).toBe("Cầu bảo trì");
      walk(13.85);
      expect(p.z).toBeCloseTo(13.85, 1);
      expect(p.y).toBeCloseTo(0, 2);
    }
  },
);

it("provides rich cover spots (>= 80) across the Sewer tunnel network", () => {
  let valid = 0;
  for (let x = -16; x <= 16; x += 2) {
    for (let z = -14; z <= 19; z += 2) {
      if (fits({ mapId: "sewer", x, y: 0, z, pose: 15, turn: 0 }, [])) {
        valid++;
      }
    }
  }
  expect(valid).toBeGreaterThanOrEqual(80);
});
