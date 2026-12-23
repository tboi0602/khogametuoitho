import { expect, it } from "vitest";
import { movePlayer, spawnMotion } from "../movement";
import { areaHint } from "./locations";

const routes = [
  ["farm", 5, -9, -15, 3, "Gác cỏ"],
  ["hotel", 6.5, -8.2, -16.6, 3.6, "Ban công lễ tân"],
  ["hotel", -6.5, -8.2, -16.6, 3.6, "Ban công lễ tân"],
  ["sewer", 16.6, 13.85, 19.76, 3.6, "Cầu bảo trì"],
  ["sewer", -16.6, 13.85, 19.76, 3.6, "Cầu bảo trì"],
] as const;

it.each(routes)(
  "walks both ways in %s at x=%f",
  (id, x, start, end, height, label) => {
    for (const hiding of [false, true]) {
      const p = {
        ...spawnMotion(id),
        x,
        z: start,
        yaw: 0,
        ...(hiding ? { pose: 0, turn: 0 } : {}),
      };
      function walk(target: number) {
        const dz = Math.sign(target - p.z);
        for (let i = 0; i < 240 && dz * (target - p.z) > 0.02375; i++)
          movePlayer(
            p,
            { dx: 0, dz, ttl: 1, jump: false, run: false, crouch: false },
            [],
            [],
            1 / 60,
          );
      }
      walk(end);
      expect(p.z).toBeCloseTo(end, 1);
      expect(p.y).toBeCloseTo(height, 2);
      expect(areaHint(id, p.x, p.z, p.y)).toBe(label);
      walk(start);
      expect(p.z).toBeCloseTo(start, 1);
      expect(p.y).toBeCloseTo(0, 2);
    }
  },
);
