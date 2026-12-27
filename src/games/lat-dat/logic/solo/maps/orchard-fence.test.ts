import { expect, it } from "vitest";
import { gardenOptions } from "../orchard/settings";
import { FRONT, GATE_CENTERS, GATE_HALF, gardenFence } from "./orchard-fence";

it.each(gardenOptions.width)("keeps the entire fence 2.4 m tall and all three gates open at width %s", (width) => {
  const walls = gardenFence(width).pieces.filter((p) => p.kind === "girder");
  expect(walls).toHaveLength(7);
  for (const { at: [x, y, z], size: [w, h] } of walls) {
    expect(y - h / 2).toBe(0);
    expect(y + h / 2).toBe(2.4);
    if (z === FRONT) {
      for (const gate of GATE_CENTERS) expect(Math.abs(x - gate) - w / 2).toBeGreaterThanOrEqual(GATE_HALF - 1e-6);
    }
  }
});
