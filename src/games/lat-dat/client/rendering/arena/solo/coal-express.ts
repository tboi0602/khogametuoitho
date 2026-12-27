import * as T from "three";
import type { Arena } from "../../../../logic/solo/maps/arena";
import { CAR_LENGTH, CAR_WIDTH, CARS, ENGINE_Z } from "../../../../logic/solo/maps/train";
import { solidShapes, type Shapes } from "../../solid-shapes";
import { firebox, furnaceFire } from "./firebox";
import { tender } from "./tender";
import { railValley } from "./rail-valley";

const iron = "#263c51", gold = "#ffbc48", cream = "#ffe7ac", red = "#be3932", jade = "#137878";

function carriage(s: Shapes, z: number, color: string) {
  s.box(color, CAR_WIDTH, 0.734, CAR_LENGTH, 0, -0.434, z);
  for (let j = 0; j < 18; j++) s.box(j % 3 ? "#ca8a56" : "#db9d67", 9.36, 0.09, 0.585, 0, -0.045, z + (j-8.5)*0.6);
  for (const side of [-1, 1]) {
    s.box(iron, 0.36, 0.114, CAR_LENGTH, side * 4.82, -0.057, z);
    s.box(gold, 0.084, 0.068, CAR_LENGTH, side * 4.58, 0, z);
    s.box(cream, 0.052, 0.12, CAR_LENGTH, side * 5, -0.36, z);
    s.box(iron, 1.02, 0.5, 10, side * 2.5, -1, z);
    for (let j = -4; j <= 4; j++) {
      s.add(new T.CylinderGeometry(0.067, 0.067, 0.044, 6), "#97a1ac", side * 4.81, 0.01, z + j * 1.2);
    }
    for (const center of [-3.67, -1.79, 1.79, 3.67]) {
      const wheel = (x: number, r: number, depth: number, paint: string) =>
        s.add(new T.CylinderGeometry(r, r, depth, 16).rotateZ(Math.PI/2), paint, side*x, -1.435, z+center);
      wheel(2.8, 0.843, 0.51, iron);
      wheel(3.065, 0.674, 0.075, red);
      wheel(3.132, 0.267, 0.091, gold);
    }
    s.box("#b0b8b9", 0.12, 0.146, 7.45, side * 3.206, -1.435, z);
  }
  for (const dx of [-1,1]) for (const dz of [-3.7, 2.7]) {
    s.box(cream, 1.05, 0.026, 0.175, dx*0.41, 0.014, z+dz, dx*0.525);
  }
}

function locomotive(s: Shapes) {
  const z = ENGINE_Z;
  firebox(s);
  s.box(red, 8.91, 0.729, 3.21, 0, 3.237, z+1.6);
  s.box(iron, 9.23, 0.235, 3.59, 0, 3.71, z+1.6);
  s.box(gold, 9.18, 0.089, 3.61, 0, 3.565, z+1.6);
  for (const sign of [-1,1]) {
    const x = sign * 3.15;
    // Cabin windows and driving wheels are also visible when looking back from the engine.
    s.box(gold, 0.085, 1.63, 2.45, sign*4.46, 2.03, z+1.6);
    s.box("#79bfd3", 0.091, 1.39, 2.22, sign*4.5, 2.03, z+1.6);
    s.box(cream, 0.106, 1.39, 0.1, sign*4.55, 2.03, z+1.6);
    s.box(gold, 0.081, 0.16, 3.2, sign*4.46, 0.5, z+1.6);
    s.box(iron, 0.38, 0.48, 8.18, sign*2.78, -0.63, z+7);
    for (let j = 0; j < 3; j++) {
      const wheelZ = z + 4.53 + 2.51*j;
      const ring = (x: number, radius: number, paint: string) =>
        s.add(new T.CylinderGeometry(radius,radius,0.18,20).rotateZ(Math.PI/2), paint, sign*x, -1.07, wheelZ);
      ring(2.81,1.19,iron);
      ring(2.98,0.987,red);
      ring(3.12,0.35,gold);
    }
    s.box(cream,0.1,0.148,5.25,sign*3.245,-1.07,z+7.04);
    s.add(new T.CylinderGeometry(0.12,0.12,7.19,8).rotateX(Math.PI/2),gold,sign*2.18,0.9,z+7.05);
    s.box(gold, 1.65, 1.35, 0.11, x, 2.595, z);
    s.box("#83d8e6", 1.45, 1.161, 0.13, x, 2.59, z-0.023);
    s.box(cream, 0.074, 1.254, 0.09, x, 2.59, z-0.082);
    s.box(iron, 1.79, 0.11, 0.25, x, 1.88, z-0.045);
    s.box(gold, 0.171, 3.54, 0.176, sign*4.26, 1.78, z);
    s.add(new T.TorusGeometry(0.397, 0.069, 6, 16), red, x, 1.17, z-0.105);
    s.box(red, 0.066, 0.776, 0.078, x, 1.17, z-0.105);
    s.box(red, 0.776, 0.066, 0.078, x, 1.17, z-0.105);
    s.box(gold, 0.211, 0.211, 0.201, x, 1.17, z-0.15);
  }
  s.add(new T.CylinderGeometry(2.13, 2.13, 7.6, 20).rotateX(Math.PI/2), jade, 0, 0.63, z+7.02);
  for (let i = 0; i < 4; i++) s.add(new T.TorusGeometry(2.15, 0.12, 6, 20), gold, 0, 0.63, z+3.93+i*2.19);
  s.box(red, 5.69, 0.684, 8.05, 0, -0.795, z+7.04);
  s.add(new T.CylinderGeometry(0.87, 0.55, 2.93, 12), iron, 0, 4.019, z+8);
  s.add(new T.CylinderGeometry(1.043, 1.043, 0.319, 12), gold, 0, 5.524, z+8);
  s.add(new T.CylinderGeometry(0.89, 0.89, 0.2, 12), iron, 0, 5.754, z+8);
  s.add(new T.CylinderGeometry(1.984, 1.984, 0.17, 24).rotateX(Math.PI/2), iron, 0, 0.63, z+10.871);
  s.add(new T.TorusGeometry(1.89, 0.086, 6, 24), gold, 0, 0.63, z+10.99);
  s.add(new T.CylinderGeometry(0.754, 0.754, 0.289, 16).rotateX(Math.PI/2), red, 0, 0.71, z+11.04);
  s.add(new T.CylinderGeometry(0.598, 0.598, 0.116, 16).rotateX(Math.PI/2), cream, 0, 0.71, z+11.23);
  for (let i = 0; i < 12; i++) {
    const a = Math.PI*i/6;
    s.add(new T.IcosahedronGeometry(0.09),gold,1.58*Math.sin(a),0.63 + 1.58*Math.cos(a),z+10.992);
  }
  s.box(red, 6.26, 0.5, 0.48, 0, -0.87, z+11.24);
  for (const side of [-1,1]) {
    s.add(new T.CylinderGeometry(0.43,0.43,0.48,12).rotateX(Math.PI/2),iron,side*2.42,-0.86,z+11.55);
    s.add(new T.CylinderGeometry(0.215,0.215,0.06,12).rotateX(Math.PI/2),gold,side*2.42,-0.86,z+11.8);
  }
}

export function coalExpress(arena: Arena) {
  const s = solidShapes();
  CARS.forEach((z,i) => carriage(s, z, [jade, "#375a99", red][i]));
  tender(s, arena);
  locomotive(s);
  const solid = s.mesh();
  const group = new T.Group().add(solid);
  const travel = railValley(group, arena.journey?.duration);
  const flames = furnaceFire(group);
  let fireTime = 0;
  const smoke = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({color: "#fffaf1", emissive: "#706556"}), 15);
  smoke.frustumCulled = false;
  group.add(smoke);
  const m = new T.Matrix4();
  function advance(seconds: number, dt?: number) {
    fireTime = dt === undefined ? seconds : fireTime + dt;
    flames.advance(fireTime);
    travel(seconds);
    for (let i = 0; i < smoke.count; i++) {
      const t = (seconds * 0.37 + i / smoke.count) % 1;
      const r = (0.38 + 1.69*t) * (1 + 0.15*Math.sin(3*i)) * (1 - T.MathUtils.smoothstep(t,0.74,1));
      const drift = Math.sin(i*8.3 + t*3.1)*1.43*t;
      smoke.setMatrixAt(i, m.makeScale(r,r*0.88,r*1.24).setPosition(drift, 5.79+7*t+drift*0.56, ENGINE_Z + 8 - t*t*16));
    }
    smoke.instanceMatrix.needsUpdate = true;
  }
  advance(0);
  return { group, solid, moving: new T.Group(), bush: new T.Group(), advance, release: () => { smoke.dispose(); flames.dispose(); } };
}
