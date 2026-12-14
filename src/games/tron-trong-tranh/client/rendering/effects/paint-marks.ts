import * as T from "three";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";
import { forward, origin, type Eye } from "../../../logic/sight";

function splatter(colors: number[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const ink = (i: number) =>
    "#" + colors[i % colors.length].toString(16).padStart(6, "0");
  ctx.fillStyle = ink(0);
  const dot = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(128, 128, 61);
  for (let i = 0; i < 27; i++) {
    ctx.fillStyle = ink(i);
    const a = i * 2.39996,
      dx = Math.cos(a),
      dy = Math.sin(a);
    const reach = 67 + ((i * 13) % 52);
    for (let j = 0; j < 10; j++) {
      const d = 46 + (reach - 46) * j * 0.09;
      dot(128 + d * dx, 128 + d * dy, 16 - j * 1.45);
    }
    dot(128 + reach * dx, 128 + reach * dy, 3 + (i % 5));
  }
  for (const [i, x, y] of [
    [0, 86, 217],
    [1, 107, 238],
    [2, 155, 202],
  ]) {
    ctx.fillStyle = ink(i);
    ctx.fillRect(x - 3, 154, 6, y - 154);
    dot(x, y, 5);
  }
  for (let i = 1; i < colors.length; i++) {
    const a = i * 2.4,
      r = 34 * Math.sqrt(i / colors.length);
    ctx.fillStyle = ink(i);
    dot(
      128 + Math.cos(a) * r,
      128 + Math.sin(a) * r,
      Math.max(2, 35 / Math.sqrt(colors.length)),
    );
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function paintMarks(room: T.Group) {
  const group = new T.Group();
  const seen = new Set<string>();
  const cast = new T.Raycaster();
  function stamp(id: string, eye: Eye, palette: () => number[]) {
    if (seen.has(id)) return;
    seen.add(id);
    cast.set(
      new T.Vector3().copy(origin(eye)),
      new T.Vector3().copy(forward(eye)),
    );
    const hit = cast.intersectObject(room, true)[0];
    if (!hit?.face || !(hit.object instanceof T.Mesh)) return;
    const normal = hit.face.normal
      .clone()
      .transformDirection(hit.object.matrixWorld);
    const rotation = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), normal),
    );
    const g = new DecalGeometry(
      hit.object,
      hit.point,
      rotation,
      new T.Vector3(0.57, 0.57, 0.06),
    );
    const colors = palette();
    const mat = new T.MeshBasicMaterial({
      map: splatter(colors),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    const splat = new T.Mesh(g, mat);
    splat.renderOrder = 1 + seen.size;
    group.add(splat);
    return { point: hit.point, normal, colors };
  }
  return {
    group,
    stamp,
  };
}
