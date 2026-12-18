import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { aura } from "./aura";

type V3 = [number, number, number];

function builder() {
  const parts: T.BufferGeometry[] = [];
  const cTop = new T.Color();
  const cBot = new T.Color();
  const cMix = new T.Color();
  const up = new T.Vector3(0, 1, 0);

  function push(raw: T.BufferGeometry, topHex: number, botHex = topHex) {
    // Compute smooth vertex normals while vertices are still shared (indexed)!
    raw.computeVertexNormals();
    const g = raw.index ? raw.toNonIndexed() : raw;
    g.deleteAttribute("uv");
    const pos = g.getAttribute("position");
    const nor = g.getAttribute("normal");
    let minY = Infinity,
      maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const span = Math.max(0.001, maxY - minY);
    cTop.setHex(topHex);
    cBot.setHex(botHex);
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - minY) / span;
      cMix.copy(cBot).lerp(cTop, t);
      const rim = 0.85 + 0.15 * Math.max(-0.5, nor.getY(i));
      colors[i * 3] = cMix.r * rim;
      colors[i * 3 + 1] = cMix.g * rim;
      colors[i * 3 + 2] = cMix.b * rim;
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }

  return {
    ellipsoid(
      topHex: number,
      botHex: number,
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      rz: number,
      tilt = 0,
      roll = 0,
      segW = 16,
      segH = 12,
    ) {
      const g = new T.SphereGeometry(1, segW, segH);
      g.scale(rx, ry, rz).rotateX(tilt).rotateZ(roll).translate(x, y, z);
      push(g, topHex, botHex);
    },
    taperedTube(
      topHex: number,
      botHex: number,
      pts: V3[],
      rStart: number,
      rEnd: number,
      tubular = 12,
      radial = 10,
      bulge = 0,
      scaleX = 1,
    ) {
      const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
      const frames = curve.computeFrenetFrames(tubular, false);
      const rings = tubular + 1;
      const verts: number[] = [];
      const indices: number[] = [];
      const P = new T.Vector3();
      const N = new T.Vector3();
      const B = new T.Vector3();
      for (let i = 0; i < rings; i++) {
        const u = i / tubular;
        curve.getPointAt(u, P);
        N.copy(frames.normals[i]);
        B.copy(frames.binormals[i]);
        const r =
          Math.max(0.002, rStart + (rEnd - rStart) * u) *
          (1 + bulge * Math.sin(Math.PI * u));
        for (let j = 0; j < radial; j++) {
          const a = (j / radial) * Math.PI * 2;
          const cos = Math.cos(a),
            sin = Math.sin(a);
          verts.push(
            P.x + r * scaleX * (cos * N.x + sin * B.x),
            P.y + r * (cos * N.y + sin * B.y),
            P.z + r * (cos * N.z + sin * B.z),
          );
        }
      }
      for (let i = 0; i < tubular; i++) {
        for (let j = 0; j < radial; j++) {
          const jNext = (j + 1) % radial;
          const a = i * radial + j;
          const b = (i + 1) * radial + j;
          const c = (i + 1) * radial + jNext;
          const d = i * radial + jNext;
          indices.push(a, b, d, b, c, d);
        }
      }
      const startCenter = verts.length / 3;
      const p0 = curve.getPointAt(0);
      verts.push(p0.x, p0.y, p0.z);
      for (let j = 0; j < radial; j++) {
        indices.push(startCenter, (j + 1) % radial, j);
      }
      const endCenter = verts.length / 3;
      const p1 = curve.getPointAt(1);
      verts.push(p1.x, p1.y, p1.z);
      const base = tubular * radial;
      for (let j = 0; j < radial; j++) {
        indices.push(endCenter, base + j, base + ((j + 1) % radial));
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
      g.setIndex(indices);
      push(g, topHex, botHex);
    },
    capsule(
      topHex: number,
      botHex: number,
      from: V3,
      to: V3,
      rStart: number,
      rEnd = rStart,
      radial = 10,
    ) {
      const a = new T.Vector3(...from);
      const b = new T.Vector3(...to);
      const delta = b.clone().sub(a);
      const len = Math.max(0.001, delta.length());
      const g = new T.CylinderGeometry(rEnd, rStart, len, radial, 2);
      g.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(up, delta.normalize()),
      );
      const mid = a.add(b).multiplyScalar(0.5);
      g.translate(mid.x, mid.y, mid.z);
      push(g, topHex, botHex);
    },
    mesh(emissiveHex?: number, emissiveIntensity = 1) {
      const mat = new T.MeshLambertMaterial({
        vertexColors: true,
        flatShading: false,
      });
      if (emissiveHex !== undefined) {
        mat.emissive.setHex(emissiveHex).multiplyScalar(emissiveIntensity);
        mat.fog = false;
      }
      return new T.Mesh(mergeGeometries(parts), mat);
    },
  };
}

export function demon() {
  const root = new T.Group();
  const body = builder();
  const skull = builder();
  const eyes = builder();

  const boneLight = 0xe8dec6;
  const boneMid = 0xcbbba0;
  const boneDark = 0x7a6a5b;
  const fleshTop = 0x2b2036;
  const fleshDeep = 0x130e1d;
  const obsidian = 0x0b0912;
  const crimson = 0x4f1626;
  const antlerBase = 0x4b373a;
  const antlerTip = 0xdfd1b8;

  // --- TORSO ---
  body.taperedTube(
    fleshTop,
    fleshDeep,
    [
      [0, 1.02, 0.08],
      [0, 1.42, 0.04],
      [0, 1.88, -0.08],
      [0, 2.24, -0.22],
    ],
    0.34,
    0.55,
    12,
    14,
    0.16,
  );
  body.ellipsoid(fleshTop, fleshDeep, 0, 2.04, 0.04, 0.62, 0.44, 0.44, 0.24);
  body.ellipsoid(obsidian, fleshDeep, 0, 1.24, 0.03, 0.36, 0.34, 0.28, -0.08);
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    const y = 1.38 + u * 0.84;
    const z = 0.28 + Math.sin(u * Math.PI) * 0.14 - u * 0.16;
    body.taperedTube(
      boneMid,
      boneDark,
      [
        [0, y, z],
        [0, y + 0.08, z + 0.14],
        [0, y + 0.03, z + 0.24],
      ],
      0.042,
      0.008,
      6,
      8,
    );
  }
  for (const s of [-1, 1]) {
    body.ellipsoid(fleshTop, fleshDeep, s * 0.68, 2.02, -0.05, 0.34, 0.32, 0.34);
    for (let i = 0; i < 6; i++) {
      const a = (i / 5) * 1.15 - 0.35;
      const sx = s * (0.44 + i * 0.072);
      const sz = -0.18 + Math.cos(a) * 0.28;
      body.taperedTube(
        i % 2 ? 0x261730 : 0x140f1e,
        obsidian,
        [
          [sx, 2.16 - i * 0.02, sz],
          [sx + s * 0.12, 1.82 - i * 0.03, sz + 0.08],
          [sx + s * 0.18, 1.44 + Math.sin(i * 2.1) * 0.12, sz + 0.15],
        ],
        0.092,
        0.01,
        6,
        7,
      );
    }
    for (let r = 0; r < 5; r++) {
      const y = 1.38 + r * 0.135;
      const w = 0.32 + r * 0.055;
      body.taperedTube(
        boneMid,
        boneDark,
        [
          [s * 0.06, y - 0.03, -0.32 - r * 0.015],
          [s * (w * 0.78), y + 0.02, -0.26],
          [s * w, y + 0.06, -0.05],
          [s * (w * 0.65), y + 0.09, 0.14],
        ],
        0.026,
        0.036,
        8,
        8,
      );
    }
  }

  // --- HEAD & NECK GROUP (pivots at neck base so player look pitch tilts skull & antlers) ---
  const head = new T.Group();
  head.position.set(0, 2.18, -0.16);

  // Sinewy forward-craned neck (local coordinates relative to head pivot).
  skull.taperedTube(
    fleshTop,
    crimson,
    [
      [0, -0.04, 0.04],
      [0, 0.22, -0.12],
      [0, 0.44, -0.28],
    ],
    0.25,
    0.18,
    8,
    12,
  );

  // Sleek, unified deer-skull cranium flowing smoothly into a tapered predatory muzzle.
  skull.taperedTube(
    boneLight,
    boneMid,
    [
      [0, 0.56, -0.16],
      [0, 0.52, -0.38],
      [0, 0.38, -0.66],
      [0, 0.25, -0.94],
      [0, 0.21, -1.04],
    ],
    0.32,
    0.09,
    14,
    14,
    0.08,
    0.88,
  );
  // Subtle occipital crest at back of skull.
  skull.ellipsoid(boneLight, boneMid, 0, 0.57, -0.28, 0.29, 0.28, 0.31, -0.12);
  // Dark hollow nasal cavity sculpted flush at the snout tip.
  skull.ellipsoid(obsidian, obsidian, 0, 0.22, -1.02, 0.052, 0.062, 0.045, -0.35);

  // Slim, menacing bony lower mandible (tucked cleanly under the upper jaw, no duck bill).
  skull.taperedTube(
    boneMid,
    boneDark,
    [
      [0, 0.28, -0.36],
      [0, 0.12, -0.62],
      [0, 0.07, -0.88],
    ],
    0.14,
    0.055,
    10,
    10,
    0,
    0.82,
  );
  // Dark recessed inner maw between upper & lower jaw.
  skull.taperedTube(
    obsidian,
    crimson,
    [
      [0, 0.26, -0.44],
      [0, 0.19, -0.68],
      [0, 0.14, -0.86],
    ],
    0.11,
    0.055,
    8,
    8,
    0,
    0.78,
  );

  for (const s of [-1, 1]) {
    // Sharp brow ridge angling down toward the bridge of the nose.
    skull.taperedTube(
      boneLight,
      boneMid,
      [
        [s * 0.26, 0.62, -0.36],
        [s * 0.23, 0.63, -0.52],
        [s * 0.12, 0.56, -0.64],
      ],
      0.048,
      0.032,
      8,
      8,
    );
    // Deep sunken orbital socket.
    skull.ellipsoid(
      obsidian,
      obsidian,
      s * 0.21,
      0.49,
      -0.52,
      0.115,
      0.135,
      0.12,
      0,
      s * 0.22,
    );
    // Curved zygomatic cheekbone arch.
    skull.taperedTube(
      boneMid,
      boneDark,
      [
        [s * 0.27, 0.42, -0.34],
        [s * 0.26, 0.36, -0.5],
        [s * 0.16, 0.33, -0.66],
      ],
      0.036,
      0.026,
      8,
      8,
    );
    // Menacing ember eyes set visibly inside the socket (glow from front & side angles).
    eyes.ellipsoid(
      0xff9c38,
      0xff2200,
      s * 0.225,
      0.495,
      -0.575,
      0.068,
      0.082,
      0.065,
      0,
      s * 0.28,
      12,
      10,
    );

    // Sharp interlocking fangs along the jaw line.
    for (let f = 0; f < 4; f++) {
      const fx = s * (0.048 + f * 0.024);
      const fz = -0.88 + f * 0.078;
      const fy = 0.23 + f * 0.02;
      skull.capsule(
        boneLight,
        boneMid,
        [fx, fy, fz],
        [fx * 0.94, fy - (f === 0 ? 0.115 : 0.08), fz - 0.01],
        0.016,
        0.002,
        7,
      );
      if (f < 3) {
        skull.capsule(
          boneMid,
          boneDark,
          [fx * 0.88, fy - 0.12, fz + 0.035],
          [fx * 0.86, fy - 0.06, fz + 0.03],
          0.012,
          0.002,
          6,
        );
      }
    }

    // Sweeping, organic curved Wendigo antlers.
    skull.taperedTube(
      antlerTip,
      antlerBase,
      [
        [s * 0.15, 0.72, -0.26],
        [s * 0.46, 0.98, -0.18],
        [s * 0.86, 1.28, -0.12],
        [s * 1.16, 1.75, -0.24],
        [s * 1.1, 2.12, -0.42],
      ],
      0.086,
      0.01,
      14,
      10,
    );
    skull.taperedTube(
      antlerTip,
      antlerBase,
      [
        [s * 0.35, 0.89, -0.21],
        [s * 0.41, 1.16, -0.44],
        [s * 0.33, 1.4, -0.62],
      ],
      0.05,
      0.007,
      8,
      8,
    );
    skull.taperedTube(
      antlerTip,
      antlerBase,
      [
        [s * 0.72, 1.18, -0.14],
        [s * 0.64, 1.5, -0.08],
        [s * 0.54, 1.78, -0.18],
      ],
      0.046,
      0.006,
      8,
      8,
    );
    skull.taperedTube(
      antlerTip,
      antlerBase,
      [
        [s * 0.96, 1.44, -0.16],
        [s * 1.3, 1.56, -0.2],
        [s * 1.52, 1.78, -0.3],
      ],
      0.042,
      0.006,
      8,
      8,
    );
  }

  head.add(skull.mesh(), eyes.mesh(0xff3d00, 2.9));
  root.add(body.mesh(), head);

  // Articulated arms and digitigrade legs.
  const limbs = [-1, 1, -1, 1].map((s, i) => {
    const arm = i < 2;
    const b = builder();
    if (arm) {
      b.taperedTube(
        fleshTop,
        fleshDeep,
        [
          [0, 0, 0],
          [s * 0.16, -0.42, 0.08],
          [s * 0.2, -0.78, 0.12],
          [s * 0.14, -1.24, -0.14],
          [s * 0.08, -1.56, -0.3],
        ],
        0.165,
        0.088,
        12,
        10,
        0.1,
      );
      b.capsule(
        boneMid,
        boneDark,
        [s * 0.2, -0.78, 0.14],
        [s * 0.25, -0.72, 0.3],
        0.042,
        0.008,
        8,
      );
      b.ellipsoid(fleshDeep, obsidian, s * 0.08, -1.58, -0.32, 0.11, 0.11, 0.12);
      for (let j = -1.5; j <= 1.5; j += 1) {
        const cx = s * 0.08 + j * 0.056;
        b.taperedTube(
          boneMid,
          obsidian,
          [
            [cx, -1.62, -0.34],
            [cx + j * 0.014, -1.86, -0.48],
            [cx + j * 0.018, -2.04, -0.44],
          ],
          0.026,
          0.004,
          6,
          7,
        );
      }
    } else {
      b.taperedTube(
        fleshTop,
        obsidian,
        [
          [0, 0, 0],
          [s * 0.08, -0.34, -0.16],
          [s * 0.06, -0.68, 0.14],
          [s * 0.04, -1.04, 0.02],
        ],
        0.19,
        0.078,
        12,
        10,
        0.12,
      );
      for (const toe of [-1, 1]) {
        b.capsule(
          obsidian,
          0x050408,
          [s * 0.04 + toe * 0.045, -1.01, 0.02],
          [s * 0.04 + toe * 0.052, -1.12, -0.11],
          0.048,
          0.02,
          8,
        );
      }
    }
    const l = b.mesh();
    l.position.set(s * (arm ? 0.72 : 0.24), arm ? 2.02 : 1.12, arm ? -0.04 : 0.04);
    root.add(l);
    return l;
  });

  const sparks = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.052, 1),
    new T.MeshBasicMaterial({
      color: 0xff6e3d,
      transparent: true,
      depthWrite: false,
    }),
    36,
  );
  const matrix = new T.Matrix4();
  sparks.frustumCulled = false;
  sparks.visible = false;
  const breath = aura();
  root.add(sparks, breath);

  let stride = 0,
    reach = 0,
    phase = 0,
    lookPitch = 0;

  return {
    root,
    flare(progress: number) {
      sparks.visible = progress > 0 && progress < 1;
      if (!sparks.visible) return;
      sparks.material.opacity = Math.sin(Math.PI * progress);
      for (let i = 0; i < sparks.count; i++) {
        const a = i * 2.4 + progress * 4.5,
          r = 0.74 + 0.54 * Math.sin(i + progress * 2.4);
        matrix
          .makeScale(0.48, 2.1, 0.48)
          .setPosition(
            r * Math.cos(a),
            3.6 * ((progress + i * 0.273) % 1),
            r * Math.sin(a),
          );
        sparks.setMatrixAt(i, matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
    animate(
      t: number,
      moving: boolean,
      strike: boolean,
      jump: number,
      dt: number,
      pitch = 0,
    ) {
      breath.material.uniforms.clock.value = t;
      const blend = 1 - Math.exp(-12 * dt);
      stride += (Number(moving) - stride) * blend;
      reach += (Number(strike) - reach) * (1 - Math.exp(-18 * dt));
      const targetPitch = T.MathUtils.clamp(pitch, -0.75, 0.75);
      lookPitch += (targetPitch - lookPitch) * blend;
      phase += dt * (3.2 + 7.4 * stride);
      root.position.y =
        4 * jump * (1 - jump) +
        0.042 * Math.sin(t * 4.6) +
        0.08 * stride * Math.abs(Math.sin(phase));
      root.rotation.x = -0.15 * stride - 0.24 * reach;
      root.rotation.z = 0.052 * Math.sin(phase) * stride;
      head.rotation.x = lookPitch + 0.04 * Math.sin(t * 3.1);
      limbs.forEach((l, i) => {
        const step =
          Math.sin(phase) *
          (0.12 + 0.64 * stride) *
          (i === 0 || i === 3 ? 1 : -1);
        l.rotation.x = i < 2 ? step * (1 - reach) + 1.75 * reach : step;
        if (i < 2) {
          l.rotation.z = (i === 0 ? -1 : 1) * (0.08 + 0.14 * reach);
        }
      });
    },
  };
}
