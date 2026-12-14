import { expect, it } from "vitest";
import * as T from "three";
import { changeCamera } from "./change-camera";
import { clearPath, free, inside, lodge, obstacles } from "../../logic/forest";
import { rules } from "../../logic/rules";
import { duration, morphEnd, warningEnd } from "../../logic/transformation";
import { maps } from "../../logic/maps";
import { elevation } from "../../logic/water";

it.each(maps)(
  "shows the transformation from a closed cabin and behind a trunk on $value",
  ({ value }) => {
    const tree = obstacles[value].find(
      (p) =>
        !p.rock &&
        Math.abs(p.x) < 25 &&
        Math.abs(p.z) < 25 &&
        [-3, 3].every((dx) => {
          const point = { x: p.x + dx, z: p.z };
          return !inside(point, 2) && free(point, false, value);
        }),
    )!;
    for (const cabin of [true, false]) {
      const s = rules.create({
        matchId: "flight",
        players: ["0", "1"].map((id, seat) => ({ id, name: id, seat })),
        random: () => 0,
        settings: { soloDeer: false, map: value },
      });
      const h = s.actors[0],
        d = s.actors[1];
      Object.assign(h, cabin ? lodge : { x: tree.x - 3, z: tree.z });
      Object.assign(d, { x: tree.x + 3, z: tree.z });
      expect(clearPath(h, d, false, value)).toBe(false);
      const home = { x: h.x, z: h.z };
      s.hide = 0;
      s.time = 0.01;
      const camera = new T.PerspectiveCamera(65, 16 / 9),
        controller = changeCamera(value);
      const initial = new T.Vector3(),
        direction = new T.Vector3(),
        original = new T.Quaternion().setFromEuler(
          new T.Euler(0.21, -1.43, 0, "YXZ"),
        );
      let closest = Infinity,
        peak = 0;
      for (let i = 0; i <= Math.round(duration * 60) + 1; i++) {
        const v = rules.getPlayerView(s, "0"),
          prior = camera.position.clone(),
          rotation = camera.quaternion.clone();
        const age = controller.sample(v, 1 / 60);
        controller.place(camera, v, 1.43, 0.21, 0, 0, 1, i / 60, 1 / 60, age);
        if (!i) initial.copy(camera.position);
        peak = Math.max(peak, camera.position.y);
        if (i) {
          expect(camera.quaternion.angleTo(rotation)).toBeLessThan(0.12);
          expect(prior.distanceTo(camera.position)).toBeLessThan(2);
        }
        if (age >= warningEnd && age <= morphEnd) {
          expect(inside(camera.position)).toBe(false);
          expect(clearPath(camera.position, d, false, value)).toBe(true);
          const target = new T.Vector3(
            d.x,
            elevation(d, value) + 1.65,
            d.z,
          ).sub(camera.position);
          closest = Math.min(closest, target.length());
          expect(
            camera.getWorldDirection(direction).dot(target.normalize()),
          ).toBeGreaterThan(0.99);
        }
        rules.step(s, 1 / 60, 0);
      }
      expect(closest).toBeLessThan(5);
      if (cabin) expect(peak).toBeGreaterThan(8);
      expect(h).toMatchObject(home);
      expect(s.open).toBe(false);
      expect(camera.position.x).toBe(initial.x);
      expect(camera.position.z).toBe(initial.z);
      expect(camera.quaternion.angleTo(original)).toBeLessThan(0.001);
    }
  },
);
