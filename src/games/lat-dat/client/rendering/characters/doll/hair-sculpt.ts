import * as T from "three";
import { animeGear, hatTheme } from "../../../../logic/look";
import type { Cut } from "./natural-hair";
import { HEAD_CENTER, HEAD_R, RIBBON_PITCH, STRAW_BRIM } from "./proportions";

export type HairVec = readonly [number, number, number];

function softWave(angle: number) {
  // Broad, silky flowing hair ridges (6–7 generous strands, never noisy jagged wrinkles).
  const phase = 7 * angle + 0.55 * Math.sin(3 * angle + 0.3) + 0.35 * Math.cos(2 * angle);
  return 0.5 - 0.5 * Math.cos(phase);
}

// Dimensions in head radii, +Z faces the viewer. Builds one buttery-smooth Pixar/Meta-style
// sculpted clay hair mesh with a strict face-clearance guard so hair never pokes through cheeks.
export function hairSculpt(hat: number) {
  const points: number[] = [],
    triangles: number[] = [];
  const gear = animeGear(hat),
    theme = hatTheme(hat);
  const pitch = gear === "ribbon" ? RIBBON_PITCH : STRAW_BRIM.pitch;
  const cos = Math.cos(pitch),
    sin = Math.sin(pitch);
  const smooth = T.MathUtils.smoothstep;

  function vertex(x: number, y: number, z: number, guardFace = false) {
    // Hard mathematical face/cheek guard for secondary sculpted volumes (buns, waves, tails):
    // keeps vertices strictly outside the doll's plump head ellipsoid so hair can NEVER clip into skin.
    if (guardFace && z > -0.15 && y < 0.88) {
      const rx = 1.07,
        ry = 1.13,
        rz = 1.06;
      const e = Math.hypot(x / rx, y / ry, z / rz);
      if (e > 1e-4 && e < 1.03) {
        const push = 1.03 / e;
        x *= push;
        y *= push;
        z *= push;
      }
    }

    if (gear === "straw" || gear === "ribbon") {
      const height = y * cos + z * sin,
        forward = z * cos - y * sin;
      const ribbon = gear === "ribbon";
      const fit = ribbon
        ? smooth(height, 0.03, 0.253) * (1 - smooth(height, 0.8, 0.993))
        : smooth(height, 0.26, 0.505);
      const limit = ribbon ? 1.174 - 0.15 * height : 1.005 - 0.24 * smooth(height, 0.97, 1.32);
      const scale = 1 - fit * (1 - Math.min(1, limit / Math.hypot(x, forward)));
      x *= scale;
      y = height * cos - scale * forward * sin;
      z = height * sin + scale * forward * cos;
    } else if (gear === "leaf" || theme === "moon" || theme === "diver") {
      const fit = smooth(y, 0.048, 0.258) * (1 - smooth(y, 0.743, 0.964));
      const scale = 1 - fit * Math.max(0, 1 - (1.088 - 0.16 * y) / Math.hypot(x, z));
      x *= scale;
      z *= scale;
    } else if (hat !== 0 && gear !== "gold") {
      const fit = smooth(y, 0.126, 0.592);
      const scale = 1 - fit * Math.max(0, 1 - 1.082 / Math.hypot(x, y / 1.1, z));
      x *= scale;
      y *= scale;
      z *= scale;
    }
    points.push(x, y, z);
    return points.length / 3 - 1;
  }

  function bridge(a: number, b: number, count: number, pole = false) {
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      if (pole) triangles.push(a, b + i, b + j);
      else triangles.push(a + i, b + i, b + j, a + i, b + j, a + j);
    }
  }

  // Unified velvety sculpted clay hair shell supporting bangs, curtains, waves, quiffs, bobs & long hair.
  function crown(cut: Cut) {
    const count = 68,
      rows = 14;
    const {
      fringe,
      temple,
      nape,
      part,
      lift,
      sweep,
      ripple,
      fullness,
      bob = false,
      curls = 0,
      quiff = 0,
      waves = 0,
      flare = 0,
      blunt = false,
      curtain = 0,
      cloud = 0,
      ringlets = 0,
    } = cut;
    const height = 1.2 + fullness * 1.1 + quiff * 0.45 + cloud * 0.4;
    let previous = vertex(0, height, 0);

    for (let row = 1; row <= rows + 4; row++) {
      const next = points.length / 3;
      const t = Math.min(row / rows, 1);
      const roll = (Math.max(0, row - rows) * Math.PI) / 4;
      const under = row === rows + 4;

      for (let j = 0; j < count; j++) {
        const a = (j / count - 0.5) * Math.PI * 2;
        const f = Math.cos(a); // +1 front center, -1 back center
        const side = smooth(f, -0.88, 0.18);
        const front = smooth(f, 0.22, 0.86);
        const split = Math.exp(-((a - part) ** 2) / 0.14);

        // Curtain bangs carve a graceful soft arch in the center while sweeping plushly over the temples.
        const curtainArch = curtain * Math.exp(-(a * a) / 0.16);
        const frontEdge = blunt ? fringe : fringe + split * lift + curtainArch;
        const baseEdge = T.MathUtils.lerp(T.MathUtils.lerp(nape, temple, side), frontEdge, front);

        const flow = a + (1 - t) * (sweep + 0.24 * Math.sin(a * 2 - part * 2));
        const ridge = softWave(flow);
        const hemWave = blunt ? 0 : ripple * (0.95 * softWave(a) + 0.28 * Math.sin(5 * a) - 0.3);

        // Long hair extends smoothly below the chin without collapsing inward into the neck!
        const scallop = ringlets ? Math.cos(14 * a + 0.51 * Math.sin(5 * a) - 3.2 * (1 - t)) : 0;
        const targetY = baseEdge + 0.08 + hemWave - ringlets * (0.28 + 0.44 * scallop) * front;
        let y: number;
        let rBase: number;
        if (targetY < -0.78) {
          // Smooth sphere-to-drape transition for shoulder-length / long hairstyles.
          const upperT = Math.min(1, t / 0.58);
          const lowerT = Math.max(0, (t - 0.58) / 0.42);
          const shoulderY = -0.34;
          const angle = upperT * Math.acos(Math.max(-0.95, Math.min(0.95, shoulderY / height)));
          if (lowerT === 0) {
            y = height * Math.cos(angle);
            rBase = Math.sin(angle);
          } else {
            y = T.MathUtils.lerp(shoulderY, targetY, lowerT);
            // Smooth continuous shoulder drape curving gently outside the jaw & shoulders.
            const drape = Math.sin(Math.acos(Math.max(-0.95, Math.min(0.95, shoulderY / height))));
            const waveOut = waves * Math.sin(lowerT * Math.PI * 2.5 + Math.cos(4 * a)) * 0.085;
            const flareOut = flare * lowerT * lowerT * 0.2;
            const bobTuck = bob ? -0.22 * lowerT * lowerT : -0.05 * lowerT * smooth(f, -0.2, 0.55);
            rBase = drape + waveOut + flareOut + bobTuck;
          }
          y -= 0.09 * Math.sin(roll);
        } else {
          const clamped = Math.max(-height + 0.05, Math.min(height - 0.05, targetY));
          const angle = t * Math.acos(clamped / height);
          y = height * Math.cos(angle) - 0.1 * Math.sin(roll);
          const bobCurve = bob && y < 0 ? 1 - 0.16 * y * y : Math.sin(angle);
          const flareOut = flare * Math.max(0, t - 0.55) * (1 - front) * 0.36;
          rBase = bobCurve + flareOut;
        }

        // Smooth pompadour / quiff wave built organically into the front-top crown.
        const quiffBell =
          quiff *
          Math.exp(-((a - part * 0.4) ** 2) / 0.55) *
          Math.sin(Math.min(1, t * 1.4) * Math.PI) *
          (0.65 + 0.35 * front);

        // Pillowy cloud-curl scallops directly in the continuous surface (visibly fluffy curls, zero disconnected balls!).
        const cloudLobe = Math.abs(Math.sin(4.5 * a + 0.65 * Math.sin(3 * t))) * Math.abs(Math.sin(4.2 * t + 0.5 * Math.cos(4 * a)));
        const cloudPuff = cloud * (0.45 + 0.55 * cloudLobe) * Math.sin(t * Math.PI * 0.94);

        const depth = (0.028 + ripple * 0.52) * ridge * ridge + split * lift * 0.24;
        const body = Math.max(1.06, 1.088 + fullness - depth * Math.sin(t * 2.4));
        const volume = 0.85 + 0.38 * Math.cos(4 * flow + t * 3.8) - 0.42 * split;
        const curl = curls * (0.35 + 0.65 * Math.abs(Math.sin(5 * a + 1.4 * t) * Math.sin(5 * t + 0.7 * Math.cos(4 * a))));
        const puff = (fullness * volume + curl + cloudPuff) * Math.sin(t * Math.PI);
        const sideWave = waves * Math.sin(t * Math.PI * 2.8 + Math.cos(4 * a) * 0.5) * (1 - front * 0.7) * 0.055;
        const lip = under ? -0.34 : 0.105 * (Math.cos(roll) - 1);

        const wave = ringlets * (0.53 + 0.47 * scallop) * Math.sin(Math.PI * t * 0.83);
        const r = (body + puff + sideWave + quiffBell * 0.55 + wave) * rBase + lip;
        const liftY = puff * 1.35 * t * (1 - t) + quiffBell * 1.05 + wave * (1 - t) + (under ? 0.16 : 0);
        vertex(r * Math.sin(a), y + liftY, r * Math.cos(a));
      }
      bridge(previous, next, count, row === 1);
      previous = next;
    }
  }

  /**
   * Plush, buttery-smooth sculpted clay ribbon / ponytail / pompadour roll along a cubic/quadratic path.
   * Uses 12 radial segments and smooth rounded ends so it looks like sculpted Meta Avatar hair.
   */
  function plushTube(
    pts: readonly HairVec[],
    radii: readonly [number, number][],
    guardFace = true,
  ) {
    const sides = 12;
    const steps = 10;
    const sample = (t: number): HairVec => {
      if (pts.length === 3) {
        const u = 1 - t;
        return [
          u * u * pts[0][0] + 2 * u * t * pts[1][0] + t * t * pts[2][0],
          u * u * pts[0][1] + 2 * u * t * pts[1][1] + t * t * pts[2][1],
          u * u * pts[0][2] + 2 * u * t * pts[1][2] + t * t * pts[2][2],
        ];
      }
      // Cubic Bézier for graceful S-curved ponytails & flowing bangs.
      const u = 1 - t;
      const b0 = u * u * u,
        b1 = 3 * u * u * t,
        b2 = 3 * u * t * t,
        b3 = t * t * t;
      return [
        b0 * pts[0][0] + b1 * pts[1][0] + b2 * pts[2][0] + b3 * pts[3][0],
        b0 * pts[0][1] + b1 * pts[1][1] + b2 * pts[2][1] + b3 * pts[3][1],
        b0 * pts[0][2] + b1 * pts[1][2] + b2 * pts[2][2] + b3 * pts[3][2],
      ];
    };
    const evalRadii = (t: number): [number, number] => {
      const idx = t * (radii.length - 1);
      const i0 = Math.min(radii.length - 2, Math.floor(idx));
      const frac = idx - i0;
      return [
        T.MathUtils.lerp(radii[i0][0], radii[i0 + 1][0], frac),
        T.MathUtils.lerp(radii[i0][1], radii[i0 + 1][1], frac),
      ];
    };

    const startPole = vertex(pts[0][0], pts[0][1], pts[0][2], guardFace);
    let previous = startPole;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const p = sample(t);
      const pPrev = sample(Math.max(0, t - 0.04));
      const pNext = sample(Math.min(1, t + 0.04));
      const tangent = new T.Vector3(pNext[0] - pPrev[0], pNext[1] - pPrev[1], pNext[2] - pPrev[2]);
      if (tangent.lengthSq() < 1e-6) tangent.set(0, -1, 0);
      else tangent.normalize();
      const out = new T.Vector3(p[0], p[1], p[2]);
      if (out.lengthSq() < 1e-4) out.set(0, 1, 0);
      else out.normalize();
      let side = new T.Vector3().crossVectors(tangent, out);
      if (side.lengthSq() < 1e-4) side = new T.Vector3().crossVectors(tangent, new T.Vector3(1, 0, 0));
      side.normalize();
      const normal = new T.Vector3().crossVectors(side, tangent).normalize();
      const [rw, rd] = evalRadii(t);
      const next = points.length / 3;
      for (let j = 0; j < sides; j++) {
        const a = (j * 2 * Math.PI) / sides;
        const cs = Math.cos(a) * rw;
        const sn = Math.sin(a) * rd;
        vertex(p[0] + side.x * cs + normal.x * sn, p[1] + side.y * cs + normal.y * sn, p[2] + side.z * cs + normal.z * sn, guardFace);
      }
      bridge(previous, next, sides, s === 1);
      previous = next;
    }
    const end = pts[pts.length - 1];
    const endPole = vertex(end[0], end[1], end[2], guardFace);
    for (let i = 0; i < sides; i++) triangles.push(previous + i, endPole, previous + ((i + 1) % sides));
  }

  // Smooth plush spheres for high buns, space buns & ponytail scrunchies.
  function oval(x: number, y: number, z: number, w: number, h: number, d: number, lean = 0) {
    const rows = 10,
      count = 14;
    let previous = vertex(x + lean, y + h, z);
    for (let row = 1; row < rows; row++) {
      const next = points.length / 3;
      const t = Math.cos((Math.PI * row) / rows),
        r = Math.sin((Math.PI * row) / rows);
      for (let j = 0; j < count; j++) {
        const angle = (j * 2 * Math.PI) / count;
        vertex(x + lean * t + w * r * Math.sin(angle), y + h * t, z + d * r * Math.cos(angle));
      }
      bridge(previous, next, count, row === 1);
      previous = next;
    }
    const end = vertex(x - lean, y - h, z);
    for (let i = 0; i < count; i++) triangles.push(previous + i, end, previous + ((i + 1) % count));
  }

  function finish(material: T.Material) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const hair = new T.Mesh(geometry, material);
    hair.position.set(...HEAD_CENTER);
    hair.scale.setScalar(HEAD_R);
    hair.castShadow = true;
    return hair;
  }
  return { crown, plushTube, oval, finish };
}
export type HairBuilder = ReturnType<typeof hairSculpt>;
