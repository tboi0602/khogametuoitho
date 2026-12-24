import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Level } from "../../../logic/levels/cloud-isle";

const IDLE = new T.Color("#ece7dc");
const LIT = new T.Color("#e0b13a");
/** Farther than the sun's shadow box (lighting.ts) plus the camera boom. */
const SHADOW_REACH = 40;
const FLAG_W = 0.95, FLAG_H = 0.6;

/** Checkpoint flags (ivory, turning mustard once reached) on wooden poles, and the glowing ring goal with sparkles. */
export function buildLandmarks(level: Level) {
  const group = new T.Group();
  const disposables: { dispose(): void }[] = [];
  const keep = <D extends { dispose(): void }>(d: D) => (disposables.push(d), d);

  const stem = new T.CylinderGeometry(0.045, 0.05, 2.5, 12).translate(0, 1.25, 0);
  const knob = new T.SphereGeometry(0.09, 16, 12).translate(0, 2.52, 0);
  const pole = keep(mergeGeometries([stem, knob]));
  stem.dispose();
  knob.dispose();
  const poleMat = keep(new T.MeshStandardMaterial({ color: "#8e6a43", roughness: 0.8 }));
  const flags = level.checkpoints.slice(1).map((cp) => {
    const material = keep(new T.MeshStandardMaterial({ color: IDLE.clone(), side: T.DoubleSide, roughness: 0.6, emissive: new T.Color("#000000") }));
    const cloth = keep(new T.PlaneGeometry(FLAG_W, FLAG_H, 12, 4).translate(FLAG_W / 2, 0, 0));
    const rest = Float32Array.from(cloth.attributes.position.array);
    const holder = new T.Group();
    holder.position.set(cp.spawn[0] + 2.2, cp.spawn[1], cp.spawn[2] - 0.5);
    const stick = new T.Mesh(pole, poleMat);
    const flag = new T.Mesh(cloth, material);
    flag.position.y = 2.15;
    stick.castShadow = flag.castShadow = true;
    holder.add(stick, flag);
    group.add(holder);
    return { holder, material, cloth, rest };
  });

  const { min, max } = level.goal;
  const centre = new T.Vector3((min[0] + max[0]) / 2, min[1] + 1.9, (min[2] + max[2]) / 2);
  const radius = (max[0] - min[0]) / 2 + 0.35;
  const ringMat = keep(new T.MeshStandardMaterial({ color: "#fffaf0", emissive: "#ffe3b0", emissiveIntensity: 1.4, roughness: 0.4 }));
  const ring = new T.Mesh(keep(new T.TorusGeometry(radius, 0.3, 24, 64)), ringMat);
  ring.position.copy(centre);
  ring.castShadow = true;
  const glowMat = keep(new T.MeshBasicMaterial({ color: "#fff6e6", transparent: true, opacity: 0.4, side: T.DoubleSide, forceSinglePass: true, depthWrite: false }));
  const glow = new T.Mesh(keep(new T.CircleGeometry(radius - 0.2, 48)), glowMat);
  glow.position.copy(centre);
  group.add(ring, glow);

  const frustum = new T.Frustum(), clip = new T.Matrix4(), reach = new T.Sphere(new T.Vector3(), 4);

  const sparkCount = 60;
  const sparkGeo = keep(new T.BufferGeometry());
  const sparkPos = new Float32Array(sparkCount * 3);
  const seeds = Array.from({ length: sparkCount }, (_, i) => ({ a: (i / sparkCount) * Math.PI * 2, s: 0.3 + ((i * 37) % 11) / 11, o: (i * 0.618) % 1 }));
  sparkGeo.setAttribute("position", new T.BufferAttribute(sparkPos, 3));
  const sparkMat = keep(new T.PointsMaterial({ color: "#fffbe0", size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
  sparkGeo.boundingSphere=new T.Sphere(centre.clone(),radius+1);
  group.add(new T.Points(sparkGeo, sparkMat));

  return {
    group,
    update(reached: number, time: number, camera: T.PerspectiveCamera, visited?: number, playerZ?: number) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      flags.forEach(({ holder, material, cloth, rest }, i) => {
        if(playerZ!==undefined&&Math.abs(level.checkpoints[i+1].spawn[2]-playerZ)>184)return;
        const on = visited===undefined?i+1<=reached:!!(visited & (1<<(i+1)));
        material.color.lerp(on ? LIT : IDLE, 0.08);
        material.emissive.set(on ? "#3a2800" : "#000000");
        // The cloth only has to wave where it, or its shadow, can be seen.
        reach.center.copy(holder.position);
        if (camera.position.distanceTo(holder.position) > SHADOW_REACH && !frustum.intersectsSphere(reach)) return;
        const pos = cloth.attributes.position as T.BufferAttribute;
        for (let v = 0; v < pos.count; v++) {
          const x = rest[v * 3];
          pos.setZ(v, Math.sin(x * 5 - time * 5 + i) * 0.09 * (x / FLAG_W));
        }
        pos.needsUpdate = true;
        cloth.computeVertexNormals();
      });
      ring.rotation.z = time * 0.25;
      glowMat.opacity = 0.32 + Math.sin(time * 2) * 0.08;
      seeds.forEach((s, i) => {
        const t = (time * 0.25 * s.s + s.o) % 1;
        const r = radius * (0.95 - t * 0.5);
        sparkPos[i * 3] = centre.x + Math.cos(s.a + time * 0.4) * r;
        sparkPos[i * 3 + 1] = centre.y + Math.sin(s.a + time * 0.4) * r;
        sparkPos[i * 3 + 2] = centre.z + (t - 0.5) * 0.8;
      });
      sparkGeo.attributes.position.needsUpdate = true;
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
