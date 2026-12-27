import * as T from "three";
import { COOP, DOOR_WIDTH, DOOR_Z, EAVES, HALF_DEPTH, HALF_WIDTH, doorX } from "../../../../../logic/solo/maps/orchard-coop";
import { solidShapes, type Shapes } from "../../../solid-shapes";
import { roof } from "./homestead";

const wood = "#834329", slat = "#d08842", iron = "#394456";

function chicken(s: Shapes, x: number, z: number) {
  s.add(new T.IcosahedronGeometry(0.32, 1).scale(1.22, 1, 1), "#ffedb7", x, 0.54, z);
  s.add(new T.IcosahedronGeometry(0.23, 1), "#fff7df", x + 0.17, 0.81, z + 0.1);
  s.add(new T.ConeGeometry(0.1, 0.2, 5).rotateX(Math.PI / 2), "#ffa21f", x + 0.17, 0.8, z + 0.36);
  s.add(new T.SphereGeometry(0.105, 7, 5), "#ec3e30", x + 0.17, 1.035, z + 0.1);
  for (const side of [-1, 1]) s.add(new T.SphereGeometry(0.03, 6, 4), "#362029", x + 0.17 + side * 0.11, 0.85, z + 0.29);
}

function gate(side: number) {
  const panel = solidShapes();
  for (let j = 0; j < 5; j++)
    panel.box(slat, 0.066, EAVES - 0.18, 0.07, (j - 2) * DOOR_WIDTH / 6, EAVES / 2);
  for (const edge of [-1, 1])
    panel.box(wood, 0.075, EAVES - 0.09, 0.13, edge * (DOOR_WIDTH - 0.075) / 2, EAVES / 2);
  for (const y of [0.13, 0.69, 2.63, EAVES - 0.1])
    panel.box(wood, DOOR_WIDTH, 0.14, 0.14, 0, y);
  for (const y of [0.38, 2.85])
    panel.box("#b56a32", DOOR_WIDTH - 0.2, 0.38, 0.09, 0, y);
  const handle = -side * (DOOR_WIDTH / 2 - 0.16);
  panel.box(iron, 0.29, 0.34, 0.16, handle, 1.22);
  panel.add(new T.TorusGeometry(0.094, 0.025, 6, 14), "#ffbf43", handle, 1.19, 0.119);
  for (const wheel of [-0.64, 0.64])
    panel.add(new T.CylinderGeometry(0.102, 0.102, 0.15, 10).rotateX(Math.PI / 2), iron, wheel, EAVES + 0.03);
  const mesh = panel.mesh();
  mesh.position.set(doorX(side, 0), 0, DOOR_Z);
  return { mesh, side };
}

export function chickenCoop() {
  const { x, z } = COOP;
  const frame = solidShapes(), back = solidShapes(), aviary = solidShapes();
  for (const side of [-1, 1]) {
    const edge = x + side * HALF_WIDTH;
    for (let j = 1; j < 13; j++)
      frame.box(slat, 0.095, EAVES, 0.082, edge, EAVES / 2, z + (j - 6.5) * 0.28);
    for (const y of [0.18, 0.78, 2.67]) frame.box(wood, 0.13, 0.16, HALF_DEPTH * 2, edge, y, z);
    for (const dz of [-HALF_DEPTH, HALF_DEPTH]) frame.box(wood, 0.23, EAVES, 0.23, edge, EAVES / 2, z + dz);
    frame.box("#b9632e", 0.26, EAVES, 0.18, x + side * 1.98, EAVES / 2, z + HALF_DEPTH);
    const wing = x + side * 3;
    aviary.box(wood, 1.65, 0.2, 1.55, wing, 0.1, z + 1);
    aviary.box("#b3642b", 1.69, 0.12, 1.58, wing, 1.2, z + 1);
    for (let j = -3; j <= 3; j++) {
      for (const dz of [0.25, 1.75]) aviary.box(slat, 0.055, 1.01, 0.065, wing + j * 0.25, 0.68, z + dz);
      aviary.box(slat, 0.07, 1.01, 0.07, wing + side * 0.77, 0.68, z + 1 + j * 0.25);
    }
    chicken(aviary, wing, z + 1);
  }
  for (let i = -7; i <= 7; i++)
    back.box(slat, 0.075, EAVES, 0.085, x + i * 0.276, EAVES / 2, z - HALF_DEPTH);
  for (const y of [0.18, 0.78, 2.67]) back.box(wood, HALF_WIDTH * 2, 0.15, 0.15, x, y, z - HALF_DEPTH);
  frame.box(iron, 7.68, 0.1, 0.14, x, EAVES + 0.08, DOOR_Z);
  frame.box(wood, 4.57, 0.3, 0.24, x, EAVES, z + HALF_DEPTH);
  roof(back, x, EAVES + 0.62, z, 5.14, 4.42);
  const shell = frame.mesh(), rear = back.mesh(), doors = [-1, 1].map(gate);
  const group = new T.Group().add(shell, rear, aviary.mesh(), ...doors.map((d) => d.mesh));
  // Keep the door readable from inside while looking through the back of the coop.
  const bounds = new T.Box3(new T.Vector3(x - HALF_WIDTH, 0, z - HALF_DEPTH), new T.Vector3(x + HALF_WIDTH, EAVES + 1, DOOR_Z));
  const ray = new T.Ray(), hit = new T.Vector3();
  function fade(mesh: typeof shell, dim: boolean) {
    if (mesh.material.transparent === dim) return;
    mesh.material.transparent = dim;
    mesh.material.depthWrite = !dim;
    mesh.material.opacity = dim ? 0.13 : 1;
    mesh.material.needsUpdate = true;
  }
  return {
    group,
    open(t: number) {
      for (const d of doors) d.mesh.position.x = doorX(d.side, t);
    },
    camera(eye: T.Vector3, focus: { x: number; y: number; z: number }) {
      ray.origin.copy(eye);
      ray.direction.set(focus.x, focus.y, focus.z).sub(eye);
      const length = ray.direction.length();
      ray.direction.normalize();
      const through = bounds.containsPoint(eye) || (!!ray.intersectBox(bounds, hit) && hit.distanceTo(eye) < length);
      rear.visible = !through || (eye.z > z - HALF_DEPTH && eye.y < EAVES);
      fade(shell, through && (Math.abs(eye.x - x) > HALF_WIDTH || focus.z > DOOR_Z));
      for (const d of doors) fade(d.mesh, through && (eye.z - DOOR_Z) * (focus.z - DOOR_Z) < 0);
    },
  };
}
