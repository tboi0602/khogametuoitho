import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { mergedSlices, plain } from "../assets/kit";

// Air currents are read from the host's authored volumes, including at side islands.
export function airways(level: Level) {
  const group = new T.Group();
  const route = level.route!;
  const parts: T.BufferGeometry[] = [];
  const place = (g: T.BufferGeometry, c: string, x: number, y: number, z: number) => {
    parts.push(plain(g, c).translate(x, y, z));
    g.dispose();
  };
  for (const [x, y, z] of route.marks) {
    for (let k = 0; k < 16; k++) {
      place(
        new T.TorusGeometry(3.6, 0.11, 6, 5, Math.PI / 8).rotateZ((k * Math.PI) / 8),
        k % 2 ? "#ffb445" : "#fff4d2",
        x,
        y,
        z,
      );
    }
  }
  for (const [i, cp] of level.checkpoints.entries()) {
    const [x, y, z] = cp.spawn;
    const color = i >= 16 ? "#9761ce" : "#ffc448";
    place(new T.RingGeometry(2.9, 3.14, 36).rotateX(-Math.PI / 2), color, x, y + 0.052, z);
    for (const side of [-1, 1])
      place(new T.BoxGeometry(0.19, 0.02, 1.1).rotateY(-side * 0.78), color, x + side * 0.36, y + 0.025, z + 1.4);
  }
  // Frame the two sockets with contrasting enamel and tie each to its floor plate.
  for (const g of route.gates) {
    const z = g.blue[2] + 3.8;
    const center = (g.blue[0] + g.gold[0]) * 0.5;
    for (const pad of [g.blue, g.gold]) {
      const [x, y, pz] = pad,
        color = pad === g.blue ? "#4de3ea" : "#ffc145",
        side = Math.sign(x - center);
      place(new T.TorusGeometry(0.62, 0.095, 8, 24), "#fff1c2", x, y + 2.4, z - 0.42);
      place(new T.CylinderGeometry(0.54, 0.54, 0.14, 20).rotateX(Math.PI / 2), "#263847", x, y + 2.4, z - 0.41);
      place(new T.BoxGeometry(0.22, 1.8, 0.1), color, x, y + 0.9, z - 0.37);
      place(new T.BoxGeometry(0.24, 0.025, z - pz - 1.6), color, x, y + 0.04, (z + pz + 1) / 2);
      for (let k = 0; k < 5; k++) {
        const xx = x + side * (1.6 + k * 1.4);
        place(new T.BoxGeometry(0.095, 3.9, 0.08), "#e3bd86", xx, y + 2, z - 0.36);
        place(
          new T.ConeGeometry(0.59, 1.12, 3).rotateX(Math.PI).scale(1, 1, 0.18),
          k % 2 ? "#fff3cf" : color,
          xx,
          y + 3.48,
          z - 0.56,
        );
      }
    }
  }
  // A striped windsock on each fork makes the take-off edge visible from below.
  for (const [i, mark] of route.marks.entries()) {
    const [x, y, z] = level.checkpoints[4 * i + 1].spawn;
    const mast = x + (i === 3 ? -1 : 1) * 8.5;
    place(new T.CylinderGeometry(0.065, 0.09, 5.2, 10), "#81462c", mast, y + 2.6, z + 4);
    const dir = new T.Vector3(mark[0] - mast, 8, mark[2] - z - 4).normalize();
    const rot = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
    for (let j = 0; j < 6; j++) {
      const r = 0.48 - j * 0.05;
      const g = new T.CylinderGeometry(r - 0.05, r, 0.56, 12, 1, true).applyQuaternion(rot);
      const l = 0.28 + 0.56 * j;
      place(g, j % 2 ? "#fff6d6" : "#f46739", mast + dir.x * l, y + 5.05 + dir.y * l, z + 4 + dir.z * l);
    }
  }
  // The revolving blades attach to a tapered stone mill, with a copper cap.
  place(new T.CylinderGeometry(2.1, 3.6, 15, 16), "#f2d5ab", -17, 17, 150);
  place(new T.ConeGeometry(3.1, 4, 16), "#ba4c33", -17, 26.5, 150);
  place(new T.CylinderGeometry(0.38, 0.38, 6, 14).rotateX(Math.PI / 2), "#87543b", -17, 21, 147.4);
  // A striped beacon is visible above the last stretch of the mist.
  for (let k = 0; k < 8; k++) {
    place(
      new T.CylinderGeometry(3.7 - k * 0.21, 3.91 - k * 0.21, 3.8, 16),
      k % 2 ? "#e56c50" : "#fff3cf",
      0,
      62 + 3.8 * k,
      534,
    );
  }
  place(new T.CylinderGeometry(3.7, 3.4, 0.7, 20), "#315b62", 0, 92, 534);
  place(new T.CylinderGeometry(2.6, 2.6, 4, 20), "#ffdd66", 0, 94, 534);
  place(new T.ConeGeometry(3.9, 3.8, 16), "#ae3f32", 0, 98, 534);
  const stone = new T.MeshLambertMaterial({ vertexColors: true });
  const objects = mergedSlices(parts).map((slice) => new T.Mesh(slice, stone));
  for (const mesh of objects) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  const glow = new T.Mesh(new T.SphereGeometry(2.75, 14, 12), new T.MeshBasicMaterial({ color: "#fff3a6" }));
  glow.position.set(0, 94, 534);
  group.add(glow);
  const air = new T.InstancedMesh(
    new T.ConeGeometry(0.083, 0.73, 6),
    new T.MeshBasicMaterial({ color: "#dafdff", transparent: true, opacity: 0.8, depthWrite: false }),
    route.wind.length * 20,
  );
  air.frustumCulled = false;
  group.add(air);
  const arrow = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3();
  return {
    group,
    update(time: number, cz: number) {
      let n = 0;
      for (const field of route.wind) {
        const [x, y, z] = field.at;
        const fade = T.MathUtils.smoothstep(98 - Math.abs(cz - z), 0, 22);
        if (!fade) continue;
        dir.set(...field.flow).normalize();
        arrow.quaternion.setFromUnitVectors(up, dir);
        for (let k = 0; k < 20; k++) {
          const phase = ((time * 0.38 + k * 0.317) % 1) - 0.5,
            a = k * 2.41;
          const r = field.radius * (0.35 + 0.095 * (k % 5));
          arrow.position
            .set(x + Math.cos(a) * r, y + field.height * 0.4, z + Math.sin(a) * r)
            .addScaledVector(dir, phase * field.height * 0.82);
          arrow.scale.setScalar(fade * Math.min(1, (0.5 - Math.abs(phase)) * 10));
          arrow.updateMatrix();
          air.setMatrixAt(n++, arrow.matrix);
        }
      }
      air.count = n;
      air.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [...objects, glow, air]) mesh.geometry.dispose();
      for (const material of [stone, glow.material, air.material]) material.dispose();
      air.dispose();
    },
  };
}
