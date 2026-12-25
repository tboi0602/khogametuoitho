import * as T from "three";
import { CASE_WIDTH, CASE_HEIGHT } from "../../../logic/solo/display-case";
import type { Arena } from "../../../logic/solo/maps/arena";
import type { SoloView } from "../../../logic/solo/snapshot";
import { solidShapes } from "../solid-shapes";
import { disposeTree } from "../characters/doll/material";

function cabinet() {
  const s = solidShapes(),
    w = CASE_WIDTH,
    h = CASE_HEIGHT;
  const trim = "#efbb57";
  for (const y of [0.14, h - 0.1]) {
    s.box("#243c51", w, 0.2, w, 0, y);
    s.box(trim, w + 0.05, 0.055, w + 0.05, 0, y + (y > 1 ? -0.1 : 0.1));
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) s.box(trim, 0.07, h, 0.07, x * (w / 2 - 0.04), h / 2, z * (w / 2 - 0.04));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const x = Math.sin(a),
      z = Math.cos(a);
    const shift = w / 2 + 0.02;
    s.box("#26384c", 0.34, 0.29, 0.07, x * shift, 0.55, z * shift, a);
    s.add(new T.TorusGeometry(0.106, 0.029, 5, 12, Math.PI), trim, x * shift, 0.69, z * shift, a);
    s.box(trim, 0.05, 0.11, 0.09, x * shift, 0.55, z * shift, a);
    for (const offset of [0.17, 0.32]) {
      s.add(
        new T.BoxGeometry(0.04, 0.39, 0.012).rotateZ(-0.63),
        "#dbfbff",
        x * shift + z * offset,
        1.93,
        z * shift - x * offset,
        a,
      );
    }
  }
  const glass = new T.Mesh(
    new T.BoxGeometry(w, h - 0.3, w),
    new T.MeshBasicMaterial({ color: "#83dbf2", transparent: true, opacity: 0.22, depthWrite: false }),
  );
  glass.position.y = h / 2;
  return new T.Group().add(s.mesh(), glass);
}

export function displayCases(arena: Arena) {
  const group = new T.Group();
  const template = cabinet();
  const cells = arena.drops.flatMap(({ at, locked }, i) => {
    if (!locked) return [];
    const cabinet = template.clone();
    cabinet.position.set(...at);
    group.add(cabinet);
    return [{ cabinet, i }];
  });
  const shards = new T.InstancedMesh(
    new T.OctahedronGeometry(0.11),
    new T.MeshBasicMaterial({ color: "#b1edff" }),
    16 * cells.length,
  );
  shards.frustumCulled = false;
  shards.count = 0;
  group.add(shards);
  const burst = new Map<number, number>();
  const fragment = new T.Object3D();
  let round = -1;
  return {
    group,
    update(v: SoloView) {
      if (round !== v.round) burst.clear();
      for (const { cabinet, i } of cells) {
        const visible = v.sealed.includes(i);
        if (round === v.round && cabinet.visible && !visible) burst.set(i, v.seconds);
        cabinet.visible = visible;
      }
      round = v.round;
      shards.count = 0;
      for (const [i, start] of burst) {
        const t = v.seconds - start;
        if (t > 0.62) {
          burst.delete(i);
          continue;
        }
        const [x, y, z] = arena.drops[i].at;
        for (let j = 0; j < 16; j++) {
          const angle = j * 2.4;
          fragment.position.set(
            x + (0.54 + 2 * t) * Math.sin(angle),
            y + 0.51 + (j % 5) * 0.37 + 1.8 * t - 5 * t * t,
            z + (0.54 + 2 * t) * Math.cos(angle),
          );
          fragment.rotation.set(angle, t * 11, j + t * 7);
          fragment.scale.setScalar(Math.max(0, 1 - t / 0.62));
          fragment.scale.y *= 1.8;
          fragment.updateMatrix();
          shards.setMatrixAt(shards.count++, fragment.matrix);
        }
      }
      if (shards.count) shards.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      group.clear();
      disposeTree(template);
      disposeTree(shards);
      shards.dispose();
    },
  };
}
