import * as T from "three";
export function seeded(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function chunks<T extends { x: number; z: number }>(
  items: readonly T[],
  size = 10,
) {
  const cells = new Map<string, { x: number; z: number; items: T[] }>();
  for (const p of items) {
    const x = (Math.floor(p.x / size) + 0.5) * size,
      z = (Math.floor(p.z / size) + 0.5) * size,
      key = x + "," + z;
    let cell = cells.get(key);
    if (!cell) {
      cell = { x, z, items: [] };
      cells.set(key, cell);
    }
    cell.items.push(p);
  }
  return Array.from(cells.values());
}
export function viewVolume() {
  const clip = new T.Frustum(),
    matrix = new T.Matrix4(),
    sphere = new T.Sphere();
  return {
    update(camera: T.Camera) {
      camera.updateMatrixWorld();
      clip.setFromProjectionMatrix(
        matrix.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
    },
    seen(x: number, y: number, z: number, r: number) {
      sphere.center.set(x, y, z);
      sphere.radius = r;
      return clip.intersectsSphere(sphere);
    },
  };
}
export type Volume = ReturnType<typeof viewVolume>;
