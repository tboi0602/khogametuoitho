import { expect, it } from "vitest";
import { viewWidth, width } from "../../logic/arena";
import { rules } from "../../logic/rules";
import { defaults } from "../../logic/settings";
import { screenToWorld, targetCamera } from "./camera";

it("increases tracking zoom with spacing and limits it to keep separated fighters visible", () => {
  const world = rules.create({
    matchId: "camera",
    players: [{ id: "a", name: "A", seat: 0 }, { id: "b", name: "B", seat: 1 }],
    settings: defaults, random: () => 0,
  });
  const [a, b] = world.fighters;
  a.x = 900;
  b.x = 950;
  const close = targetCamera(world, "a");
  b.x = 1450;
  const spread = targetCamera(world, "a");
  expect(spread.zoom).toBeGreaterThan(close.zoom);
  a.x = 50;
  b.x = width - 50;
  const max = targetCamera(world, "a");
  expect(max.zoom).toBeLessThan(spread.zoom);
  expect(screenToWorld(max, 0, 0).x).toBeLessThan(a.x);
  expect(screenToWorld(max, viewWidth, 0).x).toBeGreaterThan(b.x);
});
