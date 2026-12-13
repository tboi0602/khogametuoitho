import { it, expect } from "vitest";
import { rules } from "./rules";
import { moveCharacter } from "./character";
import { iceFields, icy, lakes, relief } from "./landforms";
import { bridgeBlocked, depth, elevation, rails } from "./water";
import { maps } from "./maps";

it("keeps the frozen fields level and the desert dry", () => {
  for (const field of iceFields) {
    expect(icy(field, "snow")).toBe(true);
    expect(elevation(field, "snow")).toBe(0);
  }
  for (const map of ["snow", "canyon"] as const) {
    for (let x = -40; x <= 40; x += 2)
      for (let z = -40; z <= 40; z += 2) {
        if (depth({ x, z }, map) !== 0)
          throw new Error(`Unexpected water at ${map} ${x},${z}`);
      }
  }
  expect(relief({ x: -25, z: -16 }, "snow")).toBeGreaterThan(3);
});
it("limits rail collisions to the river map and puts water below the shores", () => {
  for (const { value } of maps) {
    for (const rail of rails)
      expect(bridgeBlocked(rail, 0.42, value)).toBe(value === "oak");
    for (const lake of lakes[value])
      expect(elevation(lake, value)).toBeLessThan(0);
  }
});
it("coasts on ice after releasing movement and then comes to rest", () => {
  const s = rules.create({
    matchId: "ice",
    players: ["0", "1"].map((id, seat) => ({ id, seat, name: id })),
    random: () => 0,
    settings: { map: "snow", soloDeer: false },
  });
  const a = s.actors[0];
  Object.assign(a, { x: 0, z: -6 });
  Object.assign(a.input, { forward: 1, yaw: 0 });
  const tick = () => moveCharacter(s, a, 1 / 30, false);
  for (let i = 0; i < 15; i++) tick();
  const start = a.z;
  a.input.forward = 0;
  tick();
  expect(a.z).toBeLessThan(start);
  for (let i = 0; i < 60; i++) tick();
  const stop = a.z;
  tick();
  expect(a.z).toBe(stop);
  expect(start - stop).toBeLessThan(1);
});
