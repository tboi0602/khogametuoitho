import { expect, it } from "vitest";
import { fits } from "../doll";
import { areaHint } from "./locations";

it("maps all 5 Backrooms zones accurately via areaHint", () => {
  expect(areaHint("backrooms", 0, -2)).toBe("Sảnh vàng Level 0");
  expect(areaHint("backrooms", -12, -8)).toBe("Mê cung vàng");
  expect(areaHint("backrooms", -6, 12)).toBe("Hồ bơi Poolrooms");
  expect(areaHint("backrooms", 7, 12)).toBe("Phòng học tối");
  expect(areaHint("backrooms", 13.7, 0)).toBe("Hành lang Đỏ Level !");
});

it("provides rich cover spots (>= 80) across Level 0, Poolrooms, Classroom and Level !", () => {
  let valid = 0;
  for (let x = -15; x <= 15; x += 2) {
    for (let z = -15; z <= 17; z += 2) {
      if (fits({ mapId: "backrooms", x, y: 0, z, pose: 15, turn: 0 }, [])) {
        valid++;
      }
    }
  }
  expect(valid).toBeGreaterThanOrEqual(80);
});
