import { it, expect } from "vitest";
import { world } from "../../../logic/maps/world";
import { maps } from "../../../logic/maps/catalog";
import { surfaceClearance } from "./surface-clearance";

it.each(maps)(
  "separates shared floor and column faces in $value",
  ({ value }) => {
    const map = world(value);
    const source = map.visuals;
    const copy = structuredClone(source);
    const corrected = surfaceClearance(source);
    expect(source).toEqual(copy);
    expect(corrected.every((b) => b.h > 0 && b.w > 0 && b.d > 0)).toBe(true);
    for (const floor of corrected.filter((b) => b.w >= 14 && b.h < 0.4)) {
      for (const column of corrected.filter(
        (b) => b.h > 1 && b.w < 1 && b.d < 1,
      )) {
        if (
          Math.abs(column.x - floor.x) * 2 >= column.w + floor.w ||
          Math.abs(column.z - floor.z) * 2 >= column.d + floor.d
        )
          continue;
        if (column.finish === "boundary" || column.model) continue;
        expect(
          Math.abs(column.y + column.h / 2 - floor.y - floor.h / 2),
        ).toBeGreaterThan(0.00001);
      }
    }
  },
);
