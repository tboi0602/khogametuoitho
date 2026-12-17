import { expect, it } from "vitest";
import * as T from "three";
import { doorway } from "../../../logic/forest";
import { cabin } from "./cabin";
import { maps } from "../../../logic/maps";

it.each(maps)(
  "preserves a walkable doorway and a hinged arrow target in $value",
  ({ value }) => {
    const room = cabin(value);
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, 1), 0, 3);
    for (const open of [false, true]) {
      for (let i = 0; i < 36; i++) room.animate(i / 60, open);
      room.group.updateMatrixWorld(true);
      for (const x of [-0.81, 0, 0.81]) {
        ray.ray.origin.set(doorway.x + x, 1.35, doorway.z - 1.5);
        expect(ray.intersectObject(room.panel).length > 0).toBe(!open);
        expect(ray.intersectObject(room.walls)).toHaveLength(0);
      }
    }
  },
);
