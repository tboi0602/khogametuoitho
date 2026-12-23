import { it, expect } from "vitest";
import {
  decks,
  depth,
  pools,
  elevation,
  stream,
  bridgeBlocked,
  mangroveDecks,
  mangroveStream,
} from "./water";
import { travel, free } from "./forest";
import { maps } from "./maps";

it("slopes from dry ground into the river and lake and slows wading", () => {
  const river = { x: 8, z: stream(8) };
  expect(elevation(river)).toBeCloseTo(-0.69);
  expect(depth(pools[1])).toBeCloseTo(0.91);
  let last = 0;
  for (let i = 0; i <= 100; i++) {
    const y = elevation({ x: 8, z: river.z + 2 - i * 0.02 });
    expect(y).toBeLessThanOrEqual(last);
    expect(last - y).toBeLessThan(0.02);
    last = y;
  }
  const start = river.z;
  travel(river, 0, 0.3);
  expect(start - river.z).toBeGreaterThan(0.12);
  expect(start - river.z).toBeLessThan(0.21);
});
it.each(maps.filter((m) => m.value === "oak"))(
  "blocks lateral dash but permits crossing every deck in $value",
  ({ value }) => {
    for (const d of decks) {
      const p = { x: d.x, z: d.z + 4.3 };
      expect(depth(d)).toBeGreaterThan(0);
      expect(elevation(d)).toBe(d.height);
      travel(p, 0, 8.6, false, value);
      expect(p.z).toBeCloseTo(d.z - 4.3);
      for (const sign of [-1, 1]) {
        for (const offset of [-3, 0, 1.5, 3]) {
          const q = { x: d.x, z: d.z + offset };
          travel(q, (sign * Math.PI) / 2, 7, false, value);
          expect(Math.abs(q.x - d.x)).toBeLessThan(0.82);
          expect(free(q, false, value)).toBe(true);
          expect(bridgeBlocked({ x: d.x + sign * 1.33, z: q.z })).toBe(true);
        }
        const slide = { x: d.x + sign * 0.79, z: d.z + 2 };
        travel(slide, (sign * Math.PI) / 4, 6, false, value);
        expect(slide.z).toBeLessThan(d.z - 2);
      }
    }
  },
);
it("supports mangrove creek wading and open boardwalk crossings", () => {
  const creek = { x: 2, z: mangroveStream(2) };
  expect(depth(creek, "mangrove")).toBeCloseTo(0.58);
  expect(elevation(creek, "mangrove")).toBeLessThan(0);
  for (const d of mangroveDecks) {
    expect(depth(d, "mangrove")).toBeGreaterThan(0);
    expect(elevation(d, "mangrove")).toBeCloseTo(d.height);
    const p = { x: d.x, z: d.z + 4.1 };
    travel(p, 0, 8.2, false, "mangrove");
    expect(p.z).toBeCloseTo(d.z - 4.1);
  }
});
