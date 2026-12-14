import { expect, it } from "vitest";
import { spectatorCamera } from "./spectator";
it("only flies after elimination and never moves the actor", () => {
  const move = spectatorCamera(),
    keys = new Set(["KeyW", "Space"]),
    actor = { alive: true, x: 0, z: 2 };
  expect(move(actor, keys, 0, 0, 0.2)).toBeUndefined();
  actor.alive = false;
  const position = move(actor, keys, 0, 0, 0.2)!;
  expect(position.y).toBeGreaterThan(1.8);
  expect(position.z).toBeLessThan(2);
  move(actor, new Set(["KeyC", "KeyD"]), 0, 0, 1);
  expect(position.y).toBeLessThan(1.8);
  expect(position.x).toBeGreaterThan(0);
  expect(actor).toEqual({ alive: false, x: 0, z: 2 });
});
