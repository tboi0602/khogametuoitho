import { duration } from "../../logic/transformation";
import { it, expect } from "vitest";
import * as T from "three";
import { changeCamera } from "./change-camera";
import { rules } from "../../logic/rules";
it.each(["0", "1"])(
  "blends without cuts and returns control to player %s",
  (id) => {
    const s = rules.create({
      matchId: "cam",
      players: ["0", "1"].map((id, seat) => ({ id, seat, name: id })),
      random: () => 0,
      settings: { soloDeer: false },
    });
    Object.assign(s.actors[0], { x: -2, z: 10 });
    Object.assign(s.actors[1], { x: 0, z: 10 });
    s.hide = 0;
    s.time = 0.01;
    const camera = new T.PerspectiveCamera(65),
      control = changeCamera(s.map);
    for (let i = 0; i <= Math.round(duration * 60) + 2; i++) {
      const v = rules.getPlayerView(s, id);
      const prior = camera.position.clone(),
        q = camera.quaternion.clone();
      control.place(
        camera,
        v,
        0,
        0,
        0,
        0,
        1,
        i / 60,
        1 / 60,
        control.sample(v, 1 / 60),
      );
      if (i) {
        expect(camera.position.distanceTo(prior)).toBeLessThan(0.2);
        expect(camera.quaternion.angleTo(q)).toBeLessThan(0.09);
      }
      if (i === Math.round(duration * 30)) {
        if (v.hunter)
          expect(camera.getWorldDirection(new T.Vector3()).x).toBeGreaterThan(
            0.98,
          );
        else expect(camera.position.z).toBeGreaterThan(12);
      }
      rules.step(s, 1 / 60, 0);
    }
    expect(camera.position.z).toBeCloseTo(10);
    expect(camera.position.y).toBeCloseTo(id === "1" ? 2.35 : 1.53, 1);
    expect(camera.getWorldDirection(new T.Vector3()).z).toBeCloseTo(-1);
  },
);
