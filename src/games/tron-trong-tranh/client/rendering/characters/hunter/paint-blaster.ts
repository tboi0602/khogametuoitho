import * as T from "three";
export function paintBlaster() {
  const prop = new T.Group();
  function pod(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const mesh = new T.Mesh(
      new T.SphereGeometry(1, 20, 12),
      new T.MeshStandardMaterial({ color, roughness: 0.33 }),
    );
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    prop.add(mesh);
  }
  pod(0, 0, -0.06, 0.097, 0.087, 0.238, 0xff7c24);
  pod(0, 0.048, -0.12, 0.096, 0.05, 0.184, 0xffab38);
  pod(0, 0.135, -0.1, 0.081, 0.084, 0.12, 0x29e3c2);
  pod(0, 0.199, -0.1, 0.065, 0.022, 0.089, 0xf8f1c5);
  pod(0, 0, -0.35, 0.055, 0.057, 0.224, 0xf94781);
  for (let i = 0; i < 4; i++)
    pod(
      0,
      0,
      -0.45 - i * 0.025,
      0.06,
      0.061,
      0.017,
      i % 2 ? 0xff5979 : 0x2dd8b6,
    );
  pod(0, -0.106, 0, 0.045, 0.136, 0.05, 0x4b2576);
  return prop;
}
