import * as T from "three";
import { F1_H, ROOF_Y, type MuseumSpec } from "../../../../logic/solo/maps/museum";
import { CAMERA_ARC, CAMERA_RANGE, cameraMounts, sweepYaw } from "../../../../logic/solo/museum/cameras";
import { museumStations } from "../../../../logic/solo/museum/mission";
import type { MuseumView } from "../../../../logic/solo/museum/simulation";
import { solidShapes, type Shapes } from "../../solid-shapes";

/** Shared geometry for all cameras. Only the LED and floor sector change colour. */
export function createMuseumSecurity(group: T.Group, decor: Shapes, spec: MuseumSpec) {
  const mounts = cameraMounts(spec);
  const { power, drops } = museumStations(spec);
  const shell = solidShapes();
  shell.box("#e7e2d6", 0.44, 0.34, 0.66);
  shell.box("#1f3546", 0.38, 0.29, 0.1, 0, 0, 0.34);
  shell.box("#c09050", 0.48, 0.055, 0.78, 0, 0.17, 0.04);
  shell.add(new T.CylinderGeometry(0.1, 0.11, 0.1, 12).rotateX(Math.PI / 2), "#061523", 0, 0, 0.41);
  const model = shell.mesh();
  const housings = new T.InstancedMesh(model.geometry, model.material, mounts.length);
  const lights = new T.InstancedMesh(new T.SphereGeometry(0.065, 8, 6).translate(0, 0, 0.46),
    new T.MeshBasicMaterial(), mounts.length);
  const sectors = new T.InstancedMesh(
    new T.RingGeometry(0.25, CAMERA_RANGE, 22, 1, -Math.PI / 2 - CAMERA_ARC, CAMERA_ARC * 2)
      .rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.14, depthWrite: false }), mounts.length);
  for (const mesh of [housings, lights, sectors]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  for (const mount of mounts) {
    const high = mount.floor > 0 || (Math.abs(mount.x) < spec.wingX && mount.z > spec.stair.zTop &&
      mount.z < spec.halfD - spec.southBridgeD);
    const height = (high ? ROOF_Y : F1_H) - mount.y;
    decor.box("#344559", 0.09, height, 0.09, mount.x, mount.y + height / 2, mount.z);
    decor.box("#b99551", 0.32, 0.09, 0.32, mount.x, mount.y + height - 0.05, mount.z);
  }

  // Breaker cabinet on the south wall of the security room.
  decor.box("#203345", 1.18, 1.5, 0.33, power.x, 1.52, power.z);
  decor.box("#9baeb8", 1.05, 1.36, 0.06, power.x, 1.52, power.z - 0.19);
  decor.box("#193342", 0.86, 0.75, 0.08, power.x, 1.4, power.z - 0.23);
  for (const dx of [-0.27, 0, 0.27]) {
    decor.box("#f5b743", 0.17, 0.36, 0.12, power.x + dx, 1.4, power.z - 0.3);
  }
  const pilot = new T.Mesh(new T.BoxGeometry(0.65, 0.1, 0.07), new T.MeshBasicMaterial());
  pilot.position.set(power.x, 1.97, power.z - 0.25);
  group.add(pilot);

  const markers = solidShapes();
  for (const p of drops) {
    for (const radius of [1.08, 1.29]) {
      markers.add(new T.RingGeometry(radius - 0.06, radius, 36).rotateX(-Math.PI / 2), "#4df5a6", p.x, p.y + 0.055, p.z);
    }
    for (const side of [-1, 1]) {
      markers.box("#9bfad1", 0.54, 0.012, 0.15, p.x + side * 0.19, p.y + 0.058, p.z, side * Math.PI / 4);
    }
  }
  const rings = markers.mesh();
  rings.castShadow = false;
  group.add(rings);

  const transform = new T.Object3D();
  const color = new T.Color();
  return {
    sync(m: MuseumView, time: number) {
      const off = m.security.offline > 0;
      pilot.material.color.set(m.security.cooldown ? "#ff7044" : "#55ffac");
      rings.visible = m.self?.role === "thief" && !m.exitOpen;
      sectors.visible = !off && m.self?.role === "thief";
      for (const mount of mounts) {
        const i = mount.id;
        const state = m.security.lights[i];
        const yaw = off ? mount.yaw : sweepYaw(mount, time);
        color.set(off ? "#263340" : state === 2 ? "#ff3232" : state === 1 ? "#ffbd17" : "#44fca2");
        transform.position.set(mount.x, mount.y, mount.z);
        transform.rotation.set(off ? 1.15 : 0.63, yaw, 0, "YXZ");
        transform.updateMatrix();
        housings.setMatrixAt(i, transform.matrix);
        lights.setMatrixAt(i, transform.matrix);
        lights.setColorAt(i, color);
        if (sectors.visible) {
          transform.position.y = mount.floor + 0.045;
          transform.rotation.set(0, yaw, 0);
          transform.updateMatrix();
          sectors.setMatrixAt(i, transform.matrix);
          sectors.setColorAt(i, color);
        }
      }
      for (const mesh of [housings, lights, sectors]) {
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of [housings, sectors, lights]) mesh.dispose();
      for (const mesh of [housings, lights, sectors, pilot, rings]) {
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
    },
  };
}
