import { expect, it } from "vitest";
import { basin } from "./water-surface";
import { wakes } from "../effects/wakes";
import { rules } from "../../../logic/rules";
import { pools } from "../../../logic/water";
import { InstancedMesh } from "three";

it("keeps the lake sheet above the bed and fades shoreline opacity", () => {
  const { floor, sheet } = basin(0x445522, 0x33bbdd, 0xeeddaa);
  const bed = floor.geometry.getAttribute("position");
  const water = sheet.geometry.getAttribute("position");
  const tint = sheet.geometry.getAttribute("color");
  const lake = pools[0];
  let center = -1;
  for (let i = 0; i < bed.count; i++) {
    if (bed.getX(i) === lake.x && bed.getZ(i) === lake.z) center = i;
  }
  expect(center).toBeGreaterThan(0);
  expect(bed.getY(center)).toBeCloseTo(-0.91);
  expect(water.getY(center)).toBeGreaterThan(0);
  expect(tint.getW(center)).toBeGreaterThan(tint.getW(center + 13));
  expect(tint.getW(center + 15)).toBe(0);
  expect(sheet.geometry.index!.count).toBeLessThan(
    floor.geometry.index!.count / 4,
  );
});

it("reuses the same ripple buffers and clears them after leaving water", () => {
  const s = rules.create({
    matchId: "lake",
    players: ["0", "1"].map((id, seat) => ({ id, seat, name: id })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  const v = rules.getPlayerView(s, "1");
  const fx = wakes(),
    [rings, drops] = fx.group.children as InstancedMesh[];
  Object.assign(v.actors[1], pools[0]);
  fx.update(v, 1);
  expect(rings.count).toBe(1);
  expect(drops.count).toBeGreaterThan(0);
  v.actors[1].z = 0;
  fx.update(v, 2);
  expect(rings.count + drops.count).toBe(0);
});
