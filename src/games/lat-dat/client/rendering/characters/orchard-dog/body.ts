import * as T from "three";
import { solidShapes } from "../../solid-shapes";

export function orchardDog() {
  const s = solidShapes();
  const fur = "#d77829",
    cream = "#ffebba",
    dark = "#412422";
  const ball = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    s.add(new T.IcosahedronGeometry(1, 1).scale(w, h, d), color, x, y, z);
  ball(fur, 0, 0.48, 0, 0.32, 0.33, 0.52);
  ball(cream, 0, 0.45, 0.29, 0.29, 0.3, 0.24);
  s.add(new T.CylinderGeometry(0.34, 0.31, 0.12, 12), "#c42424", 0, 0.69, 0.34);
  ball(fur, 0, 0.99, 0.36, 0.47, 0.42, 0.42);
  ball(cream, 0, 0.88, 0.68, 0.29, 0.21, 0.22);
  ball(dark, 0, 0.97, 0.86, 0.109, 0.074, 0.069);
  ball("#ff7783", 0, 0.76, 0.82, 0.09, 0.15, 0.05);
  for (const side of [-1, 1]) {
    s.add(new T.ConeGeometry(0.215, 0.45, 6).rotateZ(-side * 0.39), fur, 0.326 * side, 1.34, 0.31);
    s.add(new T.ConeGeometry(0.123, 0.28, 6).rotateZ(-side * 0.39), "#9d4e32", 0.33 * side, 1.36, 0.43);
    ball(dark, side * 0.19, 1.06, 0.709, 0.056, 0.071, 0.041);
    ball("#ffffff", side * 0.19 + 0.019, 1.082, 0.739, 0.022, 0.022, 0.019);
  }
  const body = s.mesh(),
    tail = new T.Mesh(
      new T.CapsuleGeometry(0.088, 0.35, 3, 6).translate(0, 0.23, 0),
      new T.MeshLambertMaterial({ color: cream }),
    );
  tail.position.set(0, 0.49, -0.4);
  tail.rotation.x = -0.74;
  const root = new T.Group().add(body, tail);
  const legs = Array.from({ length: 4 }, (_, i) => {
    const leg = new T.Mesh(new T.CapsuleGeometry(0.094, 0.21, 3, 6).translate(0, -0.12, 0), tail.material);
    leg.position.set(i % 2 ? 0.17 : -0.17, 0.33, i < 2 ? 0.26 : -0.26);
    root.add(leg);
    return leg;
  });
  return {
    root,
    move(dog: { x: number; z: number; yaw: number; speed: number }, t: number) {
      const beat = t * dog.speed * 4.8;
      root.position.set(dog.x, 0.07 * Math.abs(Math.sin(beat)), dog.z);
      root.rotation.y = dog.yaw;
      tail.rotation.z = Math.sin(t * 12) * 0.65;
      const stride = dog.speed ? Math.cos(beat) * 0.65 : 0;
      legs.forEach((leg, i) => (leg.rotation.x = i === 1 || i === 2 ? stride : -stride));
    },
  };
}
