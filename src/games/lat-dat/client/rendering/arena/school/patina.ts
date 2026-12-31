import * as T from "three";
import { seeded } from "../../../../logic/levels/seeded";
import { softenCampusShadows } from "./soft-shadows";

export const stairPaint = "#dfc074";
export type FinishMap =
  | "lime"
  | "mahogany"
  | "stucco"
  | "masonry"
  | "slate"
  | "timber"
  | "bark"
  | "leaves"
  | "ceramic"
  | "terracotta";

// Seeded surface maps are painted once. The geometry batches sample them in metres,
// so the grain stays the same size on a windowsill and on a long perimeter wall.
function grain(seed: number) {
  const rng = seeded(seed);
  const table = Float32Array.from({ length: 256 * 256 }, rng);
  return (x: number, y: number, n: number) => {
    const a = x * n,
      b = y * n,
      i = Math.floor(a),
      j = Math.floor(b),
      u = a - i,
      v = b - j;
    const p = (ii: number, jj: number) => table[256 * (((jj % n) + n) % n) + (((ii % n) + n) % n)];
    const mix = (aa: number, bb: number, t: number) => aa + (bb - aa) * t * t * (3 - 2 * t);
    return mix(mix(p(i, j), p(i + 1, j), u), mix(p(i, j + 1), p(i + 1, j + 1), u), v);
  };
}

function clampByte(n: number) {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function paintMaps(finish: FinishMap, size: number, withBump: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const pixels = c.createImageData(size, size);

  let bumpCanvas: HTMLCanvasElement | undefined;
  let bc: CanvasRenderingContext2D | undefined;
  let bump: ImageData | undefined;
  if (withBump) {
    bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    bc = bumpCanvas.getContext("2d")!;
    bump = bc.createImageData(size, size);
  }

  const noise = grain(13734),
    noiseB = grain(29173),
    rng = seeded(7003 + finish.length * 97);
  const wood = finish === "mahogany" || finish === "timber" || finish === "bark";

  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = i / size,
        y = j / size,
        idx = 4 * (j * size + i);
      const fleck = (rng() - 0.5) * 0.25;
      // Band-limited octaves stay crisp and smooth at distance without high-frequency Nyquist shimmer.
      const cloud = noise(x, y, 4) * 0.5 + noise(x, y, 12) * 0.34 + noise(x, y, 28) * 0.16;
      const fine = noiseB(x, y, 24) * 0.65 + noiseB(x, y, 48) * 0.35;

      let r = 180,
        g = 180,
        b = 180,
        h = 128;

      if (finish === "bark") {
        // Deep longitudinal bark furrows + dry lichen/moss specks so tree trunks look organic & tactile.
        const warp = noise(x, y, 6) * 0.28 + noise(x, y, 16) * 0.12;
        const ridgeWave = Math.sin(2 * Math.PI * (x * 22 + warp * 4.6));
        const subRidge = Math.sin(2 * Math.PI * (x * 46 + noise(x, y, 24) * 2.8));
        const crack = Math.pow(Math.max(0, 0.5 - 0.5 * ridgeWave), 2.1);
        const crossCheck = noise(x, y * 0.25, 20);
        const depth = Math.max(0, Math.min(1, 0.72 - crack * 0.56 + subRidge * 0.09 + (crossCheck - 0.5) * 0.2));
        const moss = noiseB(x, y, 9) > 0.73 && depth > 0.42 ? (noiseB(x, y, 9) - 0.73) * 2.2 : 0;
        const base = 0.54 + depth * 0.52 + fleck * 0.04;
        r = 124 * base - moss * 34;
        g = 104 * base + moss * 22;
        b = 82 * base - moss * 14;
        h = 36 + depth * 200;
      } else if (wood) {
        const rings = Math.sin(2 * Math.PI * (y * 36 + cloud * 2.0));
        const grainLine = Math.sin(2 * Math.PI * (y * 72 + fine * 1.2)) * 0.03;
        const plankSeam = (y * 6) % 1 < 0.018 ? 0.18 : 0;
        const v = 0.78 + cloud * 0.28 + rings * 0.055 + grainLine + fleck * 0.03 - (rings > 0.85 ? 0.08 : 0) - plankSeam;
        const dark = finish === "mahogany";
        r = (dark ? 132 : 176) * v;
        g = (dark ? 62 : 118) * v;
        b = (dark ? 44 : 71) * v;
        h = 132 + rings * 30 + grainLine * 120 + (fine - 0.5) * 22 - plankSeam * 220;
      } else if (finish === "terracotta") {
        // Authentic overlapping Vietnamese clay roof tiles with smooth curved ribs & clean anti-moiré shading.
        const cols = 8,
          rows = 8;
        const col = Math.floor(x * cols),
          row = Math.floor(y * rows);
        const u = (x * cols) % 1,
          v = (y * rows) % 1;
        const tileSeed = Math.sin(col * 127.1 + row * 311.7) * 43758.5453;
        const tileVar = tileSeed - Math.floor(tileSeed) - 0.5;
        // Curved cylindrical clay tile rib across X + smooth overlapping shadow step along Y.
        const arch = Math.sin(u * Math.PI);
        const ribShade = 0.84 + 0.22 * arch;
        const lapShadow = v < 0.16 ? 0.72 + (v / 0.16) * 0.28 : 1;
        const soot = noise(x, y, 6) > 0.64 ? (noise(x, y, 6) - 0.64) * 0.55 : 0;
        const tone = (0.88 + tileVar * 0.15 + (cloud - 0.5) * 0.14 - soot * 0.42) * lapShadow * ribShade;
        r = (176 + tileVar * 20) * tone;
        g = (79 + tileVar * 11) * tone;
        b = (50 + tileVar * 7) * tone;
        h = 74 + arch * 112 + (1 - v) * 40 - (v < 0.1 ? 58 : 0);
      } else if (finish === "leaves") {
        const v = 0.82 + cloud * 0.28 + (fine - 0.5) * 0.12;
        r = 236 * v;
        g = 244 * v;
        b = 216 * v;
        h = 90 + cloud * 100 + (fine - 0.5) * 32;
      } else if (finish === "stucco" || finish === "lime") {
        // Sun-weathered limewash stucco with smooth trowel patina & gentle rain-drip shading (zero static noise).
        const inside = finish === "lime";
        const streak = noise(x * 1.5, y * 0.22, 14);
        const rainWash = !inside && streak > 0.66 ? (streak - 0.66) * 28 : 0;
        const tint = (cloud - 0.5) * 20 + (fine - 0.5) * 6;
        const scuff = Math.max(0, 0.215 - cloud) * 48;
        r = (inside ? 186 : 238) + tint - scuff - rainWash * 0.9;
        g = (inside ? 215 : 210) + tint - scuff - rainWash * 0.85;
        b = (inside ? 210 : 148) + tint + scuff * 0.6 - rainWash * 0.65;
        h = 128 + (cloud - 0.5) * 44 + (fine - 0.5) * 28 - scuff * 2;
      } else {
        const tile = finish === "ceramic";
        const brick = finish === "masonry";
        const row = Math.floor(y * (brick ? 14 : 8));
        const u = x * (brick ? 7 : 8) + (brick ? (row % 2) * 0.5 : 0),
          v = y * (brick ? 14 : 8);
        const joint = finish !== "slate" && (u % 1 < 0.042 || v % 1 < 0.048);
        const cellHash = Math.sin(537 * row + 13 * Math.floor(u));
        const n = cloud * 40 + (fine - 0.5) * 10 + cellHash * 6;
        if (brick) {
          r = 140 + n;
          g = r * 0.53;
          b = r * 0.34;
          h = joint ? 48 : 148 + (cloud - 0.5) * 38 + (fine - 0.5) * 24;
        } else if (tile) {
          // Classic Vietnamese classroom terrazzo/ceramic tiles with clean subtle mineral grain
          const fleckTile = (fine - 0.5) * 9;
          r = 190 + n * 0.54 + fleckTile;
          g = r * 0.92;
          b = r * 0.79;
          h = joint ? 68 : 160 + (fine - 0.5) * 10;
        } else {
          // Weathered concrete/slate stone with smooth mineral variation & crevice moss
          const moss = noiseB(x, y, 7) > 0.76 ? (noiseB(x, y, 7) - 0.76) * 48 : 0;
          r = 144 + cloud * 46 + (fine - 0.5) * 14 - moss * 0.6;
          g = r * 0.99 + moss * 0.25;
          b = r * 0.94 - moss * 0.35;
          h = 116 + (cloud - 0.5) * 56 + (fine - 0.5) * 34;
        }
        if (joint) {
          r = brick ? 188 : 154;
          g = brick ? 148 : 144;
          b = brick ? 118 : 130;
        }
      }

      pixels.data[idx] = clampByte(r);
      pixels.data[idx + 1] = clampByte(g);
      pixels.data[idx + 2] = clampByte(b);
      pixels.data[idx + 3] = 255;

      if (bump) {
        const bh = clampByte(h);
        bump.data[idx] = bh;
        bump.data[idx + 1] = bh;
        bump.data[idx + 2] = bh;
        bump.data[idx + 3] = 255;
      }
    }
  }

  c.putImageData(pixels, 0, 0);
  if (bc && bump) bc.putImageData(bump, 0, 0);

  if (finish === "leaves") {
    for (let i = 0; i < 1800; i++) {
      const x = rng() * size,
        y = rng() * size,
        rx = 3 + rng() * 9,
        ry = 1.8 + rng() * 4,
        rot = rng() * Math.PI;
      c.fillStyle = i % 3 === 0 ? "#18391844" : i % 3 === 1 ? "#2b592738" : "#d9ec9c3a";
      c.beginPath();
      c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      c.fill();

      if (bc) {
        bc.fillStyle = i % 2 ? "#ffffff33" : "#2222222b";
        bc.beginPath();
        bc.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
        bc.fill();
      }
    }
  }

  return { canvas, bumpCanvas };
}

const FINISH_CONFIG: Record<
  FinishMap,
  { metres: number; roughness: number; metalness: number; bumpScale: number; size: number }
> = {
  lime: { metres: 6.2, roughness: 0.93, metalness: 0.0, bumpScale: 0.008, size: 256 },
  mahogany: { metres: 1.4, roughness: 0.66, metalness: 0.03, bumpScale: 0.014, size: 256 },
  stucco: { metres: 7.98, roughness: 0.94, metalness: 0.0, bumpScale: 0.012, size: 512 },
  slate: { metres: 1.8, roughness: 0.89, metalness: 0.01, bumpScale: 0.018, size: 256 },
  masonry: { metres: 2.2, roughness: 0.91, metalness: 0.0, bumpScale: 0.026, size: 256 },
  timber: { metres: 1.1, roughness: 0.74, metalness: 0.02, bumpScale: 0.016, size: 256 },
  bark: { metres: 1.9, roughness: 0.97, metalness: 0.0, bumpScale: 0.068, size: 256 },
  leaves: { metres: 2.2, roughness: 0.84, metalness: 0.0, bumpScale: 0.024, size: 256 },
  ceramic: { metres: 4.0, roughness: 0.64, metalness: 0.02, bumpScale: 0.01, size: 256 },
  terracotta: { metres: 2.8, roughness: 0.82, metalness: 0.02, bumpScale: 0.03, size: 512 },
};

export function patina(finish: FinishMap, anisotropy = 8, enableBump = false) {
  const cfg = FINISH_CONFIG[finish];
  const { canvas, bumpCanvas } = paintMaps(finish, cfg.size, enableBump);

  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = anisotropy;
  texture.minFilter = T.LinearMipmapLinearFilter;

  let bumpMap: T.CanvasTexture | undefined;
  if (bumpCanvas) {
    bumpMap = new T.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
    bumpMap.anisotropy = anisotropy;
    bumpMap.minFilter = T.LinearMipmapLinearFilter;
  }

  const surface = new T.MeshStandardMaterial({
    map: texture,
    ...(bumpMap ? { bumpMap, bumpScale: cfg.bumpScale } : {}),
    roughness: cfg.roughness,
    metalness: cfg.metalness,
    vertexColors: finish === "leaves",
  });

  const bumpTag = bumpMap ? "-bump" : "-flat";
  surface.customProgramCacheKey = () =>
    (finish === "leaves" ? "school-foliage-pbr" : finish === "stucco" ? "school-stucco-pbr" : "school-weathered-pbr") +
    bumpTag;

  surface.onBeforeCompile = (shader) => {
    if (finish === "leaves") {
      // Map across curved crown clusters in local UVs + warm sunlit subsurface wrap so canopies never look plastic.
      shader.vertexShader = shader.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        vMapUv = uv * vec2(2.4, 1.5);
        #ifdef USE_BUMPMAP
        vBumpMapUv = vMapUv;
        #endif
      `,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        // Warm tropical sunlight wrap through foliage canopy
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.08, 0.10, 0.03);
      `,
      );
      return;
    }

    shader.uniforms.metres = { value: cfg.metres };
    shader.uniforms.plaster = { value: finish === "stucco" ? 1 : 0 };
    shader.vertexShader =
      "uniform float plaster; uniform float metres;\nvarying vec3 vWorldWeathered;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        `
      #include <uv_vertex>
      vec3 world = (instanceMatrix * vec4(position, 1.)).xyz;
      vWorldWeathered = world;
      vec3 n = abs(mat3(instanceMatrix) * normal);
      vec2 worldUv = (n.y > max(n.x, n.z) ? world.xz : vec2(n.x > n.z ? world.z : world.x, world.y)) / metres;
      worldUv += plaster * vec2(.127, .061) * (n.x > n.z ? world.x : world.z);
      vMapUv = worldUv;
      #ifdef USE_BUMPMAP
      vBumpMapUv = worldUv;
      #endif
    `,
      );

    if (finish === "stucco") {
      // Subtle lower-wall rain splash dampness & aged patina near ground/corridor plinths
      shader.fragmentShader =
        "varying vec3 vWorldWeathered;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float baseDamp = 1.0 - smoothstep(0.0, 0.95, max(0.0, vWorldWeathered.y - 0.35));
          float bandVar = 0.5 + 0.5 * sin(vWorldWeathered.x * 0.43 + vWorldWeathered.z * 0.37);
          diffuseColor.rgb *= mix(1.0, 0.84 + 0.07 * bandVar, baseDamp * 0.72);
        `,
        );
    }
  };
  return softenCampusShadows(surface);
}
