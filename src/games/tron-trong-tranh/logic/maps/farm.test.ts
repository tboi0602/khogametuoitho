import { expect, it } from "vitest";
import { movePlayer, spawnMotion } from "../movement";
import { fits } from "../doll";
import { areaHint } from "./locations";

it("walks up and down the Red Barn hayloft staircase as both hider and seeker", () => {
  for (const hiding of [false, true]) {
    const p = {
      ...spawnMotion("farm"),
      x: 5,
      z: -9,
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
    walk(-15);
    expect(p.z).toBeCloseTo(-15, 1);
    expect(p.y).toBeCloseTo(3, 2);
    expect(areaHint("farm", p.x, p.z, p.y)).toBe("Gác cỏ");
    walk(-9);
    expect(p.z).toBeCloseTo(-9, 1);
    expect(p.y).toBeCloseTo(0, 2);
  }
});

it("provides rich cover spots (>= 80) across the Indoor Country studio", () => {
  let valid = 0;
  for (let x = -14; x <= 14; x += 2) {
    for (let z = -16; z <= 10; z += 2) {
      if (fits({ mapId: "farm", x, y: 0, z, pose: 15, turn: 0 }, [])) {
        valid++;
      }
    }
  }
  expect(valid).toBeGreaterThanOrEqual(80);
});
