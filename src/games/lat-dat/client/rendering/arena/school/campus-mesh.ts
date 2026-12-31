import { bananaBlade, leafVeins } from "./banana-plant";
import { grassTuft } from "./meadow";
import {
  canopyCluster,
  distantRidge,
  fanBlade,
  leafClusterCard,
  packetShape,
  petalShape,
  rootFlare,
  rotorPipe,
  taperedBranch,
  turfSurface,
} from "./organic-shapes";
import * as T from "three";
import { origin, type Site } from "../../../../logic/solo/maps/school/plan";
import { foliageCardMaterial, type SprigKind } from "./foliage-cards";
import { SchoolWind, waterStream } from "./school-wind";
import { patina, type FinishMap } from "./patina";
import { softenCampusShadows } from "./soft-shadows";

type Paint = string | T.Material;
type Vec = [number, number, number];
type Instance = { matrix: T.Matrix4; color: T.Color };
const up = new T.Vector3(0, 1, 0);
const axis = new T.Vector3(0, 0, 1);

function deriveBumpFromCanvas(source: HTMLCanvasElement, anisotropy: number) {
  const w = source.width,
    h = source.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
    d[i] = d[i + 1] = d[i + 2] = lum;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  tex.minFilter = T.LinearMipmapLinearFilter;
  return tex;
}

function vault() {
  const s = new T.Shape();
  s.moveTo(-2, 0);
  s.lineTo(-2, -0.78);
  s.quadraticCurveTo(0, 0.18, 2, -0.78);
  s.lineTo(2, 0);
  return new T.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false });
}
function cloth() {
  const plane = new T.PlaneGeometry(1, 1, 18, 3);
  const a = plane.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i) + 0.5;
    a.setXYZ(i, u, a.getY(i) - 0.1 * u + 0.045 * Math.sin(u * 6), 0.1 * Math.sin(u * 9) * u);
  }
  plane.computeVertexNormals();
  return plane;
}

// Split campus-wide instanced batches into ~36m spatial chunks (Sương Đỏ style) so Three.js
// frustum-culls trees, foliage, desks, windows, and flowers behind the camera.
const CHUNK_METRES = 36;
function spatialBatches(items: Instance[]): Iterable<Instance[]> {
  if (items.length < 24) return [items];
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const item of items) {
    const m = item.matrix.elements;
    if (m[12] < minX) minX = m[12];
    if (m[12] > maxX) maxX = m[12];
    if (m[14] < minZ) minZ = m[14];
    if (m[14] > maxZ) maxZ = m[14];
  }
  if (maxX - minX <= CHUNK_METRES && maxZ - minZ <= CHUNK_METRES) return [items];
  const cells = new Map<number, Instance[]>();
  for (const item of items) {
    const m = item.matrix.elements;
    const cx = Math.floor(m[12] / CHUNK_METRES);
    const cz = Math.floor(m[14] / CHUNK_METRES);
    const key = (cx + 2048) * 4096 + (cz + 2048);
    let group = cells.get(key);
    if (!group) cells.set(key, (group = []));
    group.push(item);
  }
  return cells.values();
}

export type SurfaceOptions = {
  roughness?: number;
  metalness?: number;
  bumpScale?: number;
};

/** Keep the classrooms instanced by wing, with one shared mesh per primitive and finish. */
export class CampusMesh {
  private shapes = {
    vault: vault(),
    cloth: cloth(),
    water: waterStream(),
    turf: turfSurface(false),
    rollingTurf: turfSurface(true),
    nozzle: rotorPipe(),
    blade: fanBlade(),
    petal: petalShape(),
    banana: [bananaBlade(0), bananaBlade(1), bananaBlade(2)],
    canopy: [canopyCluster(0), canopyCluster(1), canopyCluster(2)],
    leafCard: leafClusterCard(),
    taperedBranch: taperedBranch(),
    rootFlare: rootFlare(),
    ridge: [distantRidge(0), distantRidge(1)],
    grass: grassTuft(),
    packet: packetShape(),
    curb: new T.LatheGeometry(
      [
        [0.7, 0],
        [0.7, 0.29],
        [0.68, 0.315],
        [0.68, 0.37],
        [0.7, 0.389],
        [0.93, 0.389],
        [0.96, 0.36],
        [0.96, 0.31],
        [0.91, 0.29],
        [0.91, 0],
        [0.7, 0],
      ]
        .reverse()
        .map(([x, y]) => new T.Vector2(x, y)),
      16,
    ),
    tapered: new T.CylinderGeometry(1, 0.67, 1, 12),
    disk: new T.CylinderGeometry(0.71, 0.71, 0.18, 16),
    box: new T.BoxGeometry(),
    ball: new T.IcosahedronGeometry(1, 1),
    bud: new T.DodecahedronGeometry(1),
    rod: new T.CylinderGeometry(1, 1, 1, 6),
    ring: new T.TorusGeometry(1, 0.064, 4, 12),
    face: new T.PlaneGeometry(),
  };
  readonly wind = new SchoolWind();
  private customShapes = new Set<T.BufferGeometry>();
  // Clean matte PBR base material (no non-mipmapped white-noise bumpMap) so pillars, trims & parapets stay noise-free at distance.
  private material = softenCampusShadows(
    new T.MeshStandardMaterial({
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  private petals = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.84, metalness: 0 });
  private batches = new Map<T.BufferGeometry, Map<T.Material, Instance[]>>();
  private textures = new Map<string, T.Material>();
  private basis = new T.Matrix4();
  private group = new T.Group();

  constructor(
    private invalidate: () => void,
    private anisotropy = 8,
    private enableBump = false,
    private envMap: T.Texture | null = null,
  ) {
    this.wind.bind(this.petals, "canopy");
  }

  weathered(kind: FinishMap) {
    let paint = this.textures.get(kind);
    if (!paint) {
      paint = patina(kind, this.anisotropy, this.enableBump);
      if (kind === "leaves") this.wind.bind(paint, "canopy");
      this.textures.set(kind, paint);
    }
    return paint;
  }

  sprigMaterial(kind: SprigKind) {
    const key = "sprig-" + kind;
    let paint = this.textures.get(key);
    if (!paint) {
      paint = foliageCardMaterial(kind, this.wind, this.anisotropy);
      this.textures.set(key, paint);
    }
    return paint;
  }

  picture(path: string) {
    let paint = this.textures.get(path);
    if (!paint) {
      const map = new T.TextureLoader().load(path, this.invalidate);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = this.anisotropy;
      map.minFilter = T.LinearMipmapLinearFilter;
      paint = new T.MeshBasicMaterial({ map });
      this.textures.set(path, paint);
    }
    return paint;
  }

  glass() {
    let paint = this.textures.get("glass");
    if (!paint) {
      paint = new T.MeshStandardMaterial({
        color: "#a5d3dc",
        roughness: 0.14,
        metalness: 0.16,
        ...(this.envMap ? { envMap: this.envMap, envMapIntensity: 0.72 } : {}),
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      });
      this.textures.set("glass", paint);
    }
    return paint;
  }

  at(site: Site = origin, y = 0, scale = 1) {
    this.basis.makeRotationY((site.turn * Math.PI) / 2).setPosition(site.x, y, site.z);
    if (scale !== 1) this.basis.scale(new T.Vector3(scale, scale, scale));
  }

  local(offset: Vec, scale: Vec, draw: () => void) {
    const saved = this.basis;
    this.basis = saved.clone().multiply(new T.Matrix4().makeScale(...scale).setPosition(...offset));
    draw();
    this.basis = saved;
  }

  private stamp(
    shape: T.BufferGeometry,
    paint: Paint,
    position: Vec,
    scale: Vec,
    rotate?: T.Quaternion,
    tint = "#ffffff",
  ) {
    const material = typeof paint === "string" ? this.material : paint;
    let batches = this.batches.get(shape);
    if (!batches) this.batches.set(shape, (batches = new Map()));
    let batch = batches.get(material);
    if (!batch) batches.set(material, (batch = []));
    const matrix = new T.Matrix4().compose(
      new T.Vector3(...position),
      rotate ?? new T.Quaternion(),
      new T.Vector3(...scale),
    );
    batch.push({
      matrix: matrix.premultiply(this.basis),
      color: new T.Color(typeof paint === "string" ? paint : tint),
    });
  }

  geometry(shape: T.BufferGeometry, paint: Paint, x = 0, y = 0, z = 0, yaw = 0) {
    this.customShapes.add(shape);
    this.stamp(shape, paint, [x, y, z], [1, 1, 1], new T.Quaternion().setFromAxisAngle(up, yaw));
  }

  box(p: Paint, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0, roll = 0, yaw = 0) {
    this.stamp(
      this.shapes.box,
      p,
      [x, y, z],
      [w, h, d],
      new T.Quaternion().setFromEuler(new T.Euler(tilt, yaw, roll, "YXZ")),
    );
  }

  ball(p: Paint, x: number, y: number, z: number, w: number, h: number, d: number, small = false) {
    this.stamp(small ? this.shapes.bud : this.shapes.ball, p, [x, y, z], [w, h, d]);
  }

  foliage(color: string, x: number, y: number, z: number, w: number, h: number, d: number, small = false) {
    const variant = Math.abs(Math.floor(x * 13 + z * 17 + y * 7)) % this.shapes.canopy.length;
    const yaw = (x * 1.9 + z * 2.7 + (small ? 1.1 : 0)) % (Math.PI * 2);
    this.stamp(
      this.shapes.canopy[variant],
      this.weathered("leaves"),
      [x, y, z],
      [w, h, d],
      new T.Quaternion().setFromAxisAngle(up, yaw),
      color,
    );
  }

  canopy(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    variant = 0,
    yaw = 0,
    tilt = 0,
    roll = 0,
  ) {
    this.stamp(
      this.shapes.canopy[Math.abs(variant) % this.shapes.canopy.length],
      this.weathered("leaves"),
      [x, y, z],
      [w, h, d],
      new T.Quaternion().setFromEuler(new T.Euler(tilt, yaw, roll, "YXZ")),
      color,
    );
  }

  sprig(
    kind: SprigKind,
    color: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    yaw: number,
    tilt = 0,
    roll = 0,
  ) {
    this.stamp(
      this.shapes.leafCard,
      this.sprigMaterial(kind),
      [x, y, z],
      [sx, sy, sx],
      new T.Quaternion().setFromEuler(new T.Euler(tilt, yaw, roll, "YXZ")),
      color,
    );
  }

  /** Tapered organic branch/trunk segment from `a` to `b` with bark tint support. */
  limb(p: Paint, a: Vec, b: Vec, r: number, tint = "#ffffff") {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a));
    const len = dir.length();
    if (len < 1e-4) return;
    this.stamp(
      this.shapes.taperedBranch,
      p,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [r, len, r],
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
      tint,
    );
  }

  /** Fluted organic root-buttress flare where a tree trunk meets the ground. */
  roots(p: Paint, y: number, radius: number, height: number, yaw = 0, tint = "#ffffff") {
    this.stamp(
      this.shapes.rootFlare,
      p,
      [0, y, 0],
      [radius, height, radius],
      new T.Quaternion().setFromAxisAngle(up, yaw),
      tint,
    );
  }

  /** Sculpted distant horizon ridge / treeline hill (replaces smooth toy spheres). */
  ridge(color: string, x: number, y: number, z: number, w: number, h: number, d: number, variant = 0, yaw = 0) {
    this.stamp(
      this.shapes.ridge[Math.abs(variant) % this.shapes.ridge.length],
      color,
      [x, y, z],
      [w, h, d],
      new T.Quaternion().setFromAxisAngle(up, yaw),
    );
  }

  tapered(p: Paint, x: number, y: number, z: number, radius: number, height: number) {
    this.stamp(this.shapes.tapered, p, [x, y + height / 2, z], [radius, height, radius]);
  }

  rod(p: Paint, a: Vec, b: Vec, r: number, tint = "#ffffff") {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a));
    const len = dir.length();
    if (len < 1e-4) return;
    this.stamp(
      this.shapes.rod,
      p,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [r, len, r],
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
      tint,
    );
  }

  ring(p: Paint, x: number, y: number, z: number, radius: number, normal: Vec) {
    this.stamp(
      this.shapes.ring,
      p,
      [x, y, z],
      [radius, radius, radius],
      new T.Quaternion().setFromUnitVectors(axis, new T.Vector3(...normal)),
    );
  }

  arch(x: number, y: number) {
    this.stamp(this.shapes.vault, "#f0ddb0", [x, y, 4.41], [1, 1, 1]);
  }

  treeCurb() {
    this.stamp(this.shapes.curb, this.weathered("slate"), [0, 0.012, 0], [1, 0.62, 1]);
    this.stamp(this.shapes.disk, "#566c35", [0, 0.087, 0], [1, 0.7, 1]);
  }

  turf(p: T.Material, width: number, depth: number, rolling: boolean) {
    p.vertexColors = true;
    const mat = p as T.MeshStandardMaterial;
    if (mat.map) {
      mat.map.wrapS = mat.map.wrapT = T.RepeatWrapping;
      mat.map.repeat.set(width / 3.6, depth / 3.6);
    }
    if (mat.bumpMap) {
      mat.bumpMap.wrapS = mat.bumpMap.wrapT = T.RepeatWrapping;
      mat.bumpMap.repeat.set(width / 3.6, depth / 3.6);
    }
    this.stamp(rolling ? this.shapes.rollingTurf : this.shapes.turf, p, [0, 0, 0], [width, 1, depth]);
  }

  petal(color: string, x: number, y: number, z: number, length: number, width: number, tilt: number, yaw: number) {
    this.stamp(
      this.shapes.petal,
      this.petals,
      [x, y, z],
      [length, width, width],
      new T.Quaternion().setFromEuler(new T.Euler(0, yaw, tilt, "YXZ")),
      color,
    );
  }

  private spinning(kind: "rotor" | "fan") {
    let paint = this.textures.get(kind);
    if (!paint) {
      paint = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.62, metalness: 0.22 });
      this.wind.bind(paint, kind);
      this.textures.set(kind, paint);
    }
    return paint;
  }

  fan(x: number, y: number, z: number, wall: boolean | "z" = false, bladeColor?: string) {
    const radius = wall ? 0.287 : 0.84;
    for (let blade = 0; blade < 3; blade++) {
      const q = new T.Quaternion().setFromEuler(
        new T.Euler(
          wall === "z" ? -Math.PI / 2 : 0,
          (blade * 2 * Math.PI) / 3,
          wall === true ? -Math.PI / 2 : 0,
          "ZXY",
        ),
      );
      this.stamp(
        this.shapes.blade,
        this.spinning("fan"),
        [x, y, z],
        [radius, radius, radius],
        q,
        bladeColor ?? (wall ? "#bc7640" : "#548c82"),
      );
    }
  }

  spray(angle: number, y: number, reach: number) {
    let paint = this.textures.get("water");
    if (!paint) {
      paint = new T.MeshBasicMaterial({ color: "#c2ecff", transparent: true, opacity: 0.73, depthWrite: false });
      this.wind.bind(paint, "spray");
      this.textures.set("water", paint);
    }
    const rotation = new T.Quaternion().setFromAxisAngle(up, -angle);
    this.stamp(this.shapes.nozzle, this.spinning("rotor"), [0, y, 0], [1, 1, 1], rotation, "#cca250");
    this.stamp(this.shapes.water, paint, [0, y, 0], [reach, 1, reach], rotation);
  }

  fallingLeaf(x: number, y: number, z: number, tint: string) {
    let paint = this.textures.get("falling-leaves");
    if (!paint) {
      paint = new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
      this.wind.bind(paint, "fall");
      this.textures.set("falling-leaves", paint);
    }
    paint.side = T.DoubleSide;
    this.stamp(this.shapes.petal, paint, [x, y, z], [0.193, 0.087, 0.087], undefined, tint);
  }

  snackBag(p: T.Material, x: number, y: number, z: number, yaw: number, standing: boolean) {
    const pose = new T.Quaternion().setFromEuler(new T.Euler(standing ? 0 : -Math.PI / 2, yaw, 0, "YXZ"));
    this.stamp(this.shapes.packet, p, [x, y + (standing ? 0.156 : 0.052), z], [0.221, 0.31, 0.11], pose);
  }

  bananaLeaf(y: number, length: number, tilt: number, yaw: number, tint: string) {
    const paint = this.surface("banana-leaf", 1024, 256, leafVeins, true, { roughness: 0.74, bumpScale: 0.015 });
    paint.side = T.DoubleSide;
    paint.alphaTest = 0.44;
    this.wind.bind(paint, "blade");
    this.stamp(
      this.shapes.banana[Math.floor(Math.abs(yaw) * 3) % 3],
      paint,
      [0, y, 0],
      [length, length * 0.65, length * 0.334],
      new T.Quaternion().setFromEuler(new T.Euler(0, yaw, tilt, "YXZ")),
      tint,
    );
  }

  grass(x: number, y: number, z: number, size: number, yaw: number, tint: string) {
    let paint = this.textures.get("grass-blade");
    if (!paint) {
      paint = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.88, metalness: 0 });
      this.wind.bind(paint, "grass");
      this.textures.set("grass-blade", paint);
    }
    this.stamp(
      this.shapes.grass,
      paint,
      [x, y, z],
      [size, size, size],
      new T.Quaternion().setFromAxisAngle(up, yaw),
      tint,
    );
  }

  contact(x: number, y: number, z: number, w: number, d: number) {
    const shade = this.surface(
      "contact",
      128,
      128,
      (c) => {
        const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        gradient.addColorStop(0, "#3b1c0b99");
        gradient.addColorStop(0.55, "#42271744");
        gradient.addColorStop(1, "#42271700");
        c.fillStyle = gradient;
        c.fillRect(0, 0, 128, 128);
      },
      false,
    );
    shade.transparent = true;
    shade.depthWrite = false;
    this.face(shade, x, y + 0.012, z, w, d, 0, -Math.PI / 2);
  }

  flag(p: T.Material, x: number, y: number, z: number, w: number, h: number) {
    p.side = T.DoubleSide;
    this.wind.bind(p, "flag");
    this.stamp(this.shapes.cloth, p, [x, y, z], [w, h, w]);
  }

  face(p: Paint, x: number, y: number, z: number, w: number, h: number, yaw = 0, tilt = 0) {
    this.stamp(
      this.shapes.face,
      p,
      [x, y, z],
      [w, h, 1],
      new T.Quaternion().setFromEuler(new T.Euler(tilt, yaw, 0, "YXZ")),
    );
  }

  surface(
    key: string,
    width: number,
    height: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
    lit = true,
    opts?: SurfaceOptions,
  ) {
    let paint = this.textures.get(key);
    if (!paint) {
      if (typeof document === "undefined") {
        paint = lit ? new T.MeshStandardMaterial({ roughness: opts?.roughness ?? 0.88 }) : new T.MeshBasicMaterial();
        this.textures.set(key, paint);
        return paint;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      draw(canvas.getContext("2d")!);
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = this.anisotropy;
      map.minFilter = T.LinearMipmapLinearFilter;
      if (lit) {
        const bumpScale = this.enableBump ? opts?.bumpScale : undefined;
        const bumpMap = bumpScale ? deriveBumpFromCanvas(canvas, this.anisotropy) : undefined;
        paint = softenCampusShadows(
          new T.MeshStandardMaterial({
            map,
            ...(bumpMap && bumpScale ? { bumpMap, bumpScale } : {}),
            roughness: opts?.roughness ?? 0.88,
            metalness: opts?.metalness ?? 0.01,
          }),
        );
      } else {
        paint = new T.MeshBasicMaterial({ map });
      }
      this.textures.set(key, paint);
    }
    return paint;
  }

  sign(
    label: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg = "#123e78",
    ink = "#fff9df",
    yaw = 0,
    serif = false,
  ) {
    const width = Math.min(2048, Math.round((152 * w) / h));
    const paint = this.surface(
      [label, bg, ink, serif, w, h].join("|"),
      width,
      152,
      (c) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, width, 152);
        c.strokeStyle = c.fillStyle = ink;
        c.lineWidth = 3;
        c.strokeRect(6, 6, width - 12, 140);
        c.font = serif ? "bold 78px 'Times New Roman', serif" : "bold 78px Arial,sans-serif";
        c.textAlign = "center";
        c.textBaseline = "alphabetic";
        const metrics = c.measureText(label);
        const y = (152 + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
        c.fillText(label, width / 2, y, width * 0.91);
      },
      false,
    );
    this.face(paint, x, y, z, w, h, yaw);
  }

  flush() {
    const windShapes = new Set<T.BufferGeometry>([
      ...this.shapes.canopy,
      ...this.shapes.banana,
      this.shapes.leafCard,
      this.shapes.grass,
      this.shapes.petal,
      this.shapes.cloth,
      this.shapes.water,
    ]);
    const fallingMat = this.textures.get("falling-leaves");
    for (const [shape, batches] of this.batches)
      for (const [paint, instances] of batches)
        for (const items of spatialBatches(instances)) {
          const mesh = new T.InstancedMesh(shape, paint, items.length);
          items.forEach(({ matrix, color }, i) => {
            mesh.setMatrixAt(i, matrix);
            mesh.setColorAt(i, color);
          });
          mesh.computeBoundingBox();
          mesh.computeBoundingSphere();
          if (mesh.boundingSphere) {
            // Pad bounds for wind/falling vertex shaders so swaying foliage never clips at frustum edges.
            if (paint === fallingMat) mesh.boundingSphere.radius += 7.5;
            else if (windShapes.has(shape)) mesh.boundingSphere.radius += 1.5;
          }
          const isRidge = (this.shapes.ridge as readonly T.BufferGeometry[]).includes(shape);
          // Skip shadows on tiny high-instance clutter (grass tufts, petals, buds, rings, alpha cards) for crisp FPS!
          mesh.castShadow =
            shape !== this.shapes.face &&
            shape !== this.shapes.water &&
            shape !== this.shapes.blade &&
            shape !== this.shapes.nozzle &&
            shape !== this.shapes.leafCard &&
            shape !== this.shapes.petal &&
            shape !== this.shapes.grass &&
            shape !== this.shapes.bud &&
            shape !== this.shapes.ring &&
            !isRidge &&
            !paint.transparent;
          mesh.receiveShadow = !isRidge && shape !== this.shapes.grass && shape !== this.shapes.petal;
          // Freeze static instanced chunk matrices so Three.js skips per-frame scene-graph matrix recomputation.
          mesh.updateMatrix();
          mesh.matrixAutoUpdate = false;
          this.group.add(mesh);
        }
    this.batches.clear();
    this.at();
    this.group.updateMatrix();
    this.group.matrixAutoUpdate = false;
    return this.group;
  }

  dispose() {
    this.group.children.forEach((m) => (m as T.InstancedMesh).dispose());
    Object.values(this.shapes)
      .flat()
      .forEach((s) => s.dispose());
    this.customShapes.forEach((shape) => shape.dispose());
    this.material.dispose();
    this.petals.dispose();
    for (const paint of this.textures.values()) {
      const std = paint as T.MeshStandardMaterial;
      std.map?.dispose();
      std.bumpMap?.dispose();
      paint.dispose();
    }
  }
}
