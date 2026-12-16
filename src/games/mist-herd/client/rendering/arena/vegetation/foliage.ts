import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { seeded } from "../chunks";

// One cutout atlas for the whole grove. The last quadrant is solid bark.
export function foliageAtlas() {
  if (typeof document === "undefined") return new T.Texture();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const random = seeded(7357);
  ctx.fillStyle = "white";
  ctx.fillRect(512, 512, 512, 512);
  for (let tile = 0; tile < 3; tile++) {
    ctx.save();
    ctx.translate((tile % 2) * 512, tile === 2 ? 512 : 0);
    const shrub = tile === 2,
      bloom = tile === 1;
    const leaf = (
      x: number,
      y: number,
      angle: number,
      size: number,
      light: number,
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(size, size);
      ctx.fillStyle =
        "rgb(" + [light * 0.89, light, light * 0.85].join(",") + ")";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-0.49, -0.4, -0.23, -0.72, 0, -1);
      ctx.bezierCurveTo(0.29, -0.69, 0.39, -0.26, 0, 0);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,230,.23)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -1);
      ctx.bezierCurveTo(0.29, -0.69, 0.39, -0.26, 0, 0);
      ctx.fill();
      ctx.restore();
    };
    const twigs = shrub ? 7 : 26;
    for (let j = 0; j < twigs; j++) {
      const angle = j * 2.4,
        radius = Math.sqrt((j + 0.5) / twigs);
      const x = 256 + Math.sin(angle) * radius * (shrub ? 137 : 164);
      const y =
        (shrub ? 221 : 236) + Math.cos(angle) * radius * (shrub ? 117 : 145);
      ctx.strokeStyle = shrub ? "#726944" : "#805f4f";
      ctx.lineWidth = shrub ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(256, 509);
      ctx.quadraticCurveTo(249, 349, x, y);
      ctx.stroke();
      for (let i = 0; i < (shrub ? 9 : 25); i++) {
        const a = (random() - 0.5) * 4.8,
          d = random() * (shrub ? 36 : 44);
        const px = x + Math.sin(a) * d,
          py = y - Math.cos(a) * d;
        const l = 145 + random() * 75 + (240 - y) * 0.21;
        leaf(px, py, a, (shrub ? 53 : 22) * (1 + random() * 0.68), l);
        if (bloom && i % 2 === 0) {
          const r = 6 + random() * 7;
          ctx.fillStyle = random() < 0.32 ? "#fff3ff" : "#ffdae8";
          for (let k = 0; k < 5; k++) {
            ctx.beginPath();
            ctx.arc(
              px + r * Math.cos(k * 1.257),
              py + r * Math.sin(k * 1.257),
              r * 0.79,
              0,
              2 * Math.PI,
            );
            ctx.fill();
          }
          ctx.fillStyle = "#ffb15d";
          ctx.beginPath();
          ctx.arc(px, py, r * 0.49, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  const atlas = new T.CanvasTexture(canvas);
  atlas.anisotropy = 2;
  return atlas;
}

// Each fan grows from a branch tip. Its normal follows the crown, not the card.
export function sprays(atlas: T.Texture) {
  const p: number[] = [],
    uv: number[] = [],
    c: number[] = [],
    n: number[] = [];
  function fan(
    base: T.Vector3,
    angle: number,
    rise: number,
    reach: number,
    width: number,
    tint: number,
    tile: number,
  ) {
    const color = new T.Color(tint);
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    for (const [s, t] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      const side = s * width * 0.5;
      p.push(
        base.x + dx * reach * t - dz * side,
        base.y + rise * t + side * 0.38 * Math.sin(angle * 3.73),
        base.z + dz * reach * t + dx * side,
      );
      const value = 0.54 + 0.67 * t;
      c.push(color.r * value, color.g * value, color.b * value);
      n.push(0.48 * dx, 0.877, 0.48 * dz);
      uv.push(
        ((tile % 2) + 0.5 + s * 0.492) / 2,
        (tile === 2 ? 0 : 0.5) + 0.004 + 0.492 * t,
      );
    }
  }
  function finish(mesh: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>) {
    const solid = mesh.geometry;
    solid.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        new Float32Array(solid.attributes.position.count * 2).fill(0.75),
        2,
      ),
    );
    const coords = solid.attributes.uv;
    for (let i = 0; i < coords.count; i++) coords.setY(i, 0.25);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    mesh.geometry = mergeGeometries([solid, g]);
    mesh.material.map = atlas;
    mesh.material.alphaTest = 0.34;
    mesh.material.side = T.DoubleSide;
    mesh.material.shadowSide = T.DoubleSide;
    return mesh;
  }
  return { fan, finish };
}
