import * as T from "three";
import { water } from "../../../../logic/water";
import { inside } from "../../../../logic/forest";
import type { MapId } from "../../../../logic/maps";
import { chunks, seeded, type Volume } from "../chunks";
import { pathDistance, icy, relief } from "../../../../logic/landforms";
import { tiers, type Tier } from "../../quality/tiers";
import { type Wind, sway } from "../../materials/wind";

export function grass(map: MapId, wind: Wind) {
  const random = seeded(241),
    points = [];
  for (
    let i = 0;
    i <
    (map === "snow"
      ? 9000
      : map === "canyon"
        ? 4900
        : map === "cove"
          ? 15500
          : map === "mangrove"
            ? 28000
            : 54000);
    i++
  ) {
    const x = random() * 80 - 40,
      z = random() * 80 - 40;
    if (
      water({ x, z }, map) ||
      icy({ x, z }, map) ||
      inside({ x, z }, 0.3) ||
      pathDistance(x, z, map) < random() * 0.28 - 0.14
    )
      continue;
    points.push({
      x,
      z,
      h: 0.18 + random() * 0.19 + 0.063 * Math.sin(x * 0.88 + z),
      seed: random(),
      y: relief({ x, z }, map),
    });
  }
  const cells = chunks(points),
    geo = new T.InstancedBufferGeometry(),
    verts: number[] = [],
    index: number[] = [];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094,
      c = Math.cos(a),
      s = Math.sin(a);
    for (const [x, y] of [
      [-0.033, 0],
      [0.033, 0],
      [-0.02, 0.61],
      [0.02, 0.61],
      [0, 1],
    ]) {
      const d = 0.045 + (0.105 + 0.038 * i) * y * y;
      verts.push(x * c + s * d, y * (1 - 0.095 * i), d * c - x * s);
    }
    const j = i * 5;
    index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2, j + 2, j + 3, j + 4);
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setIndex(index);
  const patches = new T.InstancedBufferAttribute(
    new Float32Array(points.length * 4),
    4,
  ).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("tuft", patches);
  const order = new T.InstancedBufferAttribute(
    new Float32Array(points.length),
    1,
  ).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("sampleOrder", order);
  const heights = new T.InstancedBufferAttribute(
    new Float32Array(points.length),
    1,
  ).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("baseY", heights);
  const range = { value: 30 };
  const material = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: false,
  });
  const palette =
    map === "canyon"
      ? [0xbb692b, 0xffd682]
      : map === "cove"
        ? [0x498043, 0xc8d956]
        : map === "snow"
          ? [0x7192a8, 0xf4faff]
          : map === "glow"
            ? [0x145e65, 0x5cddc2]
            : map === "bloom"
              ? [0x44702b, 0xe5ed72]
              : map === "mangrove"
                ? [0x2e643a, 0x99cc5b]
                : [0x44782e, 0xbade68];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uWind: wind,
      uRange: range,
      rootTint: { value: new T.Color(palette[0]) },
      tipTint: { value: new T.Color(palette[1]) },
    });
    shader.vertexShader =
      "attribute float baseY;attribute vec4 tuft;attribute float sampleOrder;uniform float uWind,uRange;uniform vec3 rootTint,tipTint;varying vec3 blade;\n" +
      shader.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          "vec3 objectNormal=vec3(.14,.97,.15);",
        )
        .replace(
          "#include <begin_vertex>",
          `
 vec3 p=vec3(tuft.x,baseY,tuft.y);
 float h=position.y;
 float a=tuft.w*6.283;
 vec2 offset=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xz;
 float dist=distance(cameraPosition.xz,p.xz);
 float cutoff=min(uRange,sampleOrder>.53?15.:sampleOrder>.21?23.:uRange);
 float fade=1.-smoothstep(cutoff-5.,cutoff,dist);
 vec3 transformed=p+vec3(offset.x,tuft.z*h,offset.y)*fade;
 float gust=(${sway});
 float flutter=sin(uWind*3.1-p.x*1.2-p.z*.53+tuft.w*.9);
 vec2 drift=vec2(.34+gust+.19*flutter,.4*gust+.26*flutter);
 transformed.xz+=drift*tuft.z*.31*h*h*fade;
 transformed.y-=dot(drift,drift)*.036*tuft.z*h*h*fade;
 blade=mix(rootTint,tipTint,smoothstep(.0,1.,h))*(.82+.2*tuft.w+.115*sin(p.x*.67+p.z*.43));
 `,
        );
    shader.fragmentShader =
      "varying vec3 blade;\n" +
      shader.fragmentShader
        .replace("#include <color_fragment>", "diffuseColor.rgb*=blade;")
        .replace(
          "#include <normal_fragment_begin>",
          "#include <normal_fragment_begin>\nnormal*=faceDirection;",
        );
  };
  const mesh = new T.Mesh(geo, material);
  mesh.frustumCulled = false;
  // Seed order inside each cell stays fixed. Change only the sampled prefix.
  let lastX = Infinity,
    lastZ = Infinity,
    lastYaw = Infinity,
    lastPitch = Infinity,
    lastZoom = 0,
    lastAspect = 0,
    lastTier = "";
  const dir = new T.Vector3();
  return {
    mesh,
    update(camera: T.Camera, view: Volume, tier: Tier) {
      const cfg = tiers[tier];
      range.value = cfg.grass;
      camera.getWorldDirection(dir);
      const yaw = Math.atan2(dir.x, dir.z);
      const { x, z } = camera.position;
      if (
        lastTier === tier &&
        Math.abs(lastPitch - dir.y) < 0.06 &&
        lastAspect === camera.projectionMatrix.elements[0] &&
        lastZoom === camera.projectionMatrix.elements[5] &&
        Math.abs(lastX - x) + Math.abs(lastZ - z) < 0.65 &&
        Math.abs(yaw - lastYaw) < 0.09
      )
        return;
      lastX = x;
      lastZ = z;
      lastPitch = dir.y;
      lastAspect = camera.projectionMatrix.elements[0];
      lastZoom = camera.projectionMatrix.elements[5];
      lastTier = tier;
      lastYaw = yaw;
      let n = 0;
      for (const cell of cells) {
        const d = Math.hypot(cell.x - x, cell.z - z);
        if (d > cfg.grass + 7.2 || !view.seen(cell.x, 0, cell.z, 11)) continue;
        const count = Math.floor(
          cell.items.length * cfg.density * (d < 16 ? 1 : d < 24 ? 0.53 : 0.21),
        );
        for (let i = 0; i < count; i++) {
          const p = cell.items[i];
          heights.setX(n, p.y);
          order.setX(n, i / (cell.items.length * cfg.density));
          patches.setXYZW(n++, p.x, p.z, p.h, p.seed);
        }
      }
      geo.instanceCount = n;
      heights.clearUpdateRanges();
      if (n) heights.addUpdateRange(0, n);
      heights.needsUpdate = true;
      order.clearUpdateRanges();
      if (n) order.addUpdateRange(0, n);
      order.needsUpdate = true;
      patches.clearUpdateRanges();
      if (n) patches.addUpdateRange(0, n * 4);
      patches.needsUpdate = true;
    },
  };
}
