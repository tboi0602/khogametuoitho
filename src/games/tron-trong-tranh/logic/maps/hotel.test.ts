import { expect, it } from "vitest";
import { movePlayer, spawnMotion } from "../movement";
import { fits } from "../doll";
import { areaHint } from "./locations";

it.each([6.5, -6.5])(
  "walks both ways up the grand lobby staircase at x=%f to the mezzanine balcony",
  (x) => {
    for (const hiding of [false, true]) {
      const p = {
        ...spawnMotion("hotel"),
        x,
        z: -8.2,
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
      walk(-16.6);
      expect(p.z).toBeCloseTo(-16.6, 1);
      expect(p.y).toBeCloseTo(3.6, 2);
      expect(areaHint("hotel", p.x, p.z, p.y)).toBe("Ban công lễ tân");
      walk(-8.2);
      expect(p.z).toBeCloseTo(-8.2, 1);
      expect(p.y).toBeCloseTo(0, 2);
    }
  },
);

it("provides rich cover spots (>= 80) across the Royal-Blue Penguin Hotel", () => {
  let valid = 0;
  for (let x = -15; x <= 15; x += 2) {
    for (let z = -18; z <= 14; z += 2) {
      if (fits({ mapId: "hotel", x, y: 0, z, pose: 15, turn: 0 }, [])) {
        valid++;
      }
    }
  }
  expect(valid).toBeGreaterThanOrEqual(80);
});
