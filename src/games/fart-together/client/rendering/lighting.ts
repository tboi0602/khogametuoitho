import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { CourseData } from "../../logic/types";

export const WORLD_SCALE = 1 / 25; // 25 logic px = 1 meter in 3D world

export type ThemeAtmosphere = {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fog: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  waterShallow: string;
  waterDeep: string;
  bankSand: string;
  landTop: string;
  hillNear: string;
  cliffSide: string;
  mountainInner: string;
  mountainOuter: string;
  cloudTint: string;
  cloudGlow: string;
};

// Soft sunlit stylized clay-world palettes aligned with Lật Đật's bright inviting clarity
export const BIOME_ATMOSPHERE: Record<CourseData["theme"], ThemeAtmosphere> = {
  jungle: {
    skyTop: "#49a8f5",
    skyMid: "#94d4fc",
    skyHorizon: "#e8f6ff",
    fog: "#d8effa",
    fogDensity: 0.0031,
    sunColor: "#fff4dc",
    sunIntensity: 2.35,
    hemiSky: "#e3f5ff",
    hemiGround: "#7b9c5c",
    waterShallow: "#34d6e6",
    waterDeep: "#127cb5",
    bankSand: "#edd9b0",
    landTop: "#89b860",
    hillNear: "#75a650",
    cliffSide: "#9c8266",
    mountainInner: "#5c9e78",
    mountainOuter: "#7db6c9",
    cloudTint: "#ffffff",
    cloudGlow: "#fff8ec",
  },
  mill: {
    skyTop: "#5aa2e6",
    skyMid: "#a5d0f2",
    skyHorizon: "#edf2f7",
    fog: "#dfe9f2",
    fogDensity: 0.0032,
    sunColor: "#ffefd4",
    sunIntensity: 2.25,
    hemiSky: "#e6f1ff",
    hemiGround: "#848a64",
    waterShallow: "#42cadb",
    waterDeep: "#1b7499",
    bankSand: "#decba7",
    landTop: "#87a660",
    hillNear: "#739452",
    cliffSide: "#947e68",
    mountainInner: "#6f8d72",
    mountainOuter: "#8da9bf",
    cloudTint: "#ffffff",
    cloudGlow: "#fff5e6",
  },
  volcano: {
    skyTop: "#543252",
    skyMid: "#b55d62",
    skyHorizon: "#f5b07d",
    fog: "#df946a",
    fogDensity: 0.0035,
    sunColor: "#ffd6a3",
    sunIntensity: 2.45,
    hemiSky: "#ffcba8",
    hemiGround: "#66403c",
    waterShallow: "#2fa5be",
    waterDeep: "#15526c",
    bankSand: "#8a6b62",
    landTop: "#6a4e52",
    hillNear: "#573d42",
    cliffSide: "#443035",
    mountainInner: "#5d3b46",
    mountainOuter: "#87535b",
    cloudTint: "#ffdfc9",
    cloudGlow: "#ffbe8c",
  },
};

export type LightingRig = {
  follow(x: number, y: number, z: number, time?: number): void;
  dispose(): void;
};

/**
 * Builds sky dome with visible sun + halo, 2 dense low-to-mid volumetric 3D cloud decks right inside
 * the 3rd-person camera frame, a 360° two-tier stylized mountain/volcano horizon ring (eliminating
 * any barren flat horizon edge!), RoomEnvironment IBL, and soft shadows.
 */
export function createAtmosphereAndLights(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  theme: CourseData["theme"],
): LightingRig {
  const atmo = BIOME_ATMOSPHERE[theme];
  scene.background = new T.Color(atmo.skyHorizon);
  scene.fog = new T.FogExp2(atmo.fog, atmo.fogDensity);

  // Soft prefiltered IBL environment (matching Lật Đật) for plush clay highlights
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTex = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = envTex;
  scene.environmentIntensity = 0.3;

  // Forward-angled warm afternoon sun clearly visible in the sky above the river horizon!
  const skySunDir = new T.Vector3(0.32, 0.24, -0.92).normalize();
  const shadowLightDir = new T.Vector3(0.48, 0.72, -0.5).normalize();

  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  // 1. Rich Multi-Stop Sky Dome with Sun Disc, Atmospheric Halo & Soft Painted High Wisps
  const skyGeo = new T.SphereGeometry(430, 32, 20);
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new T.Color(atmo.skyTop) },
      mid: { value: new T.Color(atmo.skyMid) },
      horizon: { value: new T.Color(atmo.skyHorizon) },
      sunDir: { value: skySunDir },
      time: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 mid;
      uniform vec3 horizon;
      uniform vec3 sunDir;
      uniform float time;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.24, h));
        col = mix(col, top, smoothstep(0.22, 0.75, h));

        // Subtle high-altitude cirrus cloud wisps painted seamlessly into the sky
        float az = atan(d.x, -d.z);
        float wisp = sin(az * 7.0 + time * 0.04 + h * 12.0) * cos(az * 11.0 - h * 18.0);
        float wispMask = smoothstep(0.10, 0.26, h) * (1.0 - smoothstep(0.32, 0.58, h));
        col = mix(col, mix(horizon, vec3(1.0), 0.7), smoothstep(0.35, 0.9, wisp) * wispMask * 0.22);

        // Glowing warm sun disc + soft halo
        float s = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.97, 0.88) * (pow(s, 360.0) * 1.15 + pow(s, 28.0) * 0.28 + pow(s, 5.0) * 0.14);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  geos.push(skyGeo);
  mats.push(skyMat);
  const skyMesh = new T.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // 2. Abundant Fluffy Multi-Puff 3D Volumetric Clouds (positioned right inside the 3rd-person sky band!)
  // Camera at y~8.4 looking slightly down sees y = 12..46m at dist = 125..230m.
  const cloudGroup = new T.Group();
  const puffGeo = new T.IcosahedronGeometry(1, 2);
  const cloudMat = new T.MeshLambertMaterial({
    color: atmo.cloudTint,
    emissive: atmo.cloudGlow,
    emissiveIntensity: 0.45,
    fog: false,
  });
  const cloudShadeMat = new T.MeshLambertMaterial({
    color: theme === "volcano" ? "#e09c82" : "#d9ecfa",
    emissive: atmo.cloudTint,
    emissiveIntensity: 0.24,
    fog: false,
  });
  geos.push(puffGeo);
  mats.push(cloudMat, cloudShadeMat);

  type CloudPuffSpec = { x: number; y: number; z: number; sx: number; sy: number; sz: number; shade: boolean };
  const cloudPuffs: CloudPuffSpec[] = [];

  // Tier A: 30 lush low-mid horizon cumulus banks (clearly visible across the top third of the screen!)
  for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * Math.PI * 2 + (i % 3) * 0.04;
    const dist = 155 + (i % 4) * 22;
    const cx = Math.cos(angle) * dist;
    const cz = Math.sin(angle) * dist;
    const cy = 19 + (i % 4) * 5.2;
    const scale = 1.05 + (i % 3) * 0.32;
    const tx = -Math.sin(angle);
    const tz = Math.cos(angle);
    const offsets = [
      { o: -9.5, dy: -1.4, r: 5.4, shade: true },
      { o: -4.6, dy: 0.8, r: 7.0, shade: false },
      { o: 0.4, dy: 2.2, r: 8.2, shade: false },
      { o: 5.6, dy: 0.6, r: 6.6, shade: false },
      { o: 10.2, dy: -1.5, r: 5.0, shade: true },
    ];
    for (const p of offsets) {
      cloudPuffs.push({
        x: cx + tx * p.o * scale,
        y: cy + p.dy * scale,
        z: cz + tz * p.o * scale,
        sx: p.r * 1.42 * scale,
        sy: p.r * 0.68 * scale,
        sz: p.r * 1.05 * scale,
        shade: p.shade,
      });
    }
  }

  // Tier B: 20 higher soaring fluffy cloud clusters (fills upper sky on turns & high camera view)
  for (let i = 0; i < 20; i++) {
    const angle = ((i + 0.5) / 20) * Math.PI * 2;
    const dist = 110 + (i % 3) * 32;
    const cx = Math.cos(angle) * dist;
    const cz = Math.sin(angle) * dist;
    const cy = 34 + (i % 3) * 6.5;
    const scale = 0.9 + (i % 3) * 0.25;
    const tx = -Math.sin(angle);
    const tz = Math.cos(angle);
    for (let k = -1; k <= 1; k++) {
      const r = k === 0 ? 7.2 : 5.1;
      cloudPuffs.push({
        x: cx + tx * k * 5.8 * scale,
        y: cy + (k === 0 ? 1.1 : -0.6) * scale,
        z: cz + tz * k * 5.8 * scale,
        sx: r * 1.45 * scale,
        sy: r * 0.62 * scale,
        sz: r * 1.05 * scale,
        shade: k !== 0,
      });
    }
  }

  const brightPuffs = cloudPuffs.filter((p) => !p.shade);
  const shadedPuffs = cloudPuffs.filter((p) => p.shade);
  const dummy = new T.Object3D();

  const brightInst = new T.InstancedMesh(puffGeo, cloudMat, brightPuffs.length);
  brightInst.frustumCulled = false;
  brightPuffs.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();
    brightInst.setMatrixAt(idx, dummy.matrix);
  });
  brightInst.instanceMatrix.needsUpdate = true;

  const shadedInst = new T.InstancedMesh(puffGeo, cloudShadeMat, shadedPuffs.length);
  shadedInst.frustumCulled = false;
  shadedPuffs.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();
    shadedInst.setMatrixAt(idx, dummy.matrix);
  });
  shadedInst.instanceMatrix.needsUpdate = true;
  cloudGroup.add(brightInst, shadedInst);
  scene.add(cloudGroup);

  // 3. 360° Two-Tier Stylized Mountain & Volcano Horizon Ring (seals the ENTIRE distant horizon!)
  const horizonGroup = new T.Group();
  const peakGeo = new T.ConeGeometry(1, 1, 7);
  const domeGeo = new T.DodecahedronGeometry(1, 1);
  const innerMtnMat = new T.MeshLambertMaterial({ color: atmo.mountainInner, fog: true });
  const outerMtnMat = new T.MeshLambertMaterial({ color: atmo.mountainOuter, fog: true });
  const capMat = new T.MeshLambertMaterial({
    color: theme === "volcano" ? "#ff5c1a" : "#e8f6ff",
    emissive: theme === "volcano" ? "#ff3b00" : "#cce8fa",
    emissiveIntensity: theme === "volcano" ? 0.65 : 0.16,
    fog: true,
  });
  geos.push(peakGeo, domeGeo);
  mats.push(innerMtnMat, outerMtnMat, capMat);

  const innerCount = 34;
  const outerCount = 42;
  const innerInst = new T.InstancedMesh(theme === "jungle" ? domeGeo : peakGeo, innerMtnMat, innerCount);
  const outerInst = new T.InstancedMesh(peakGeo, outerMtnMat, outerCount);
  const capInst = new T.InstancedMesh(peakGeo, capMat, 14);
  innerInst.frustumCulled = false;
  outerInst.frustumCulled = false;
  capInst.frustumCulled = false;

  for (let i = 0; i < innerCount; i++) {
    const a = (i / innerCount) * Math.PI * 2;
    const dist = 165 + ((i * 19) % 28);
    const radius = 24 + ((i * 13) % 16);
    const h = 18 + ((i * 17) % 22);
    dummy.position.set(Math.cos(a) * dist, theme === "jungle" ? h * 0.25 - 3 : h * 0.48 - 2, Math.sin(a) * dist);
    dummy.rotation.set(0, i * 1.3, 0);
    dummy.scale.set(radius, h, radius * (0.85 + (i % 3) * 0.15));
    dummy.updateMatrix();
    innerInst.setMatrixAt(i, dummy.matrix);
  }
  innerInst.instanceMatrix.needsUpdate = true;

  let capIdx = 0;
  for (let i = 0; i < outerCount; i++) {
    const a = ((i + 0.5) / outerCount) * Math.PI * 2;
    const dist = 235 + ((i * 23) % 36);
    const radius = 34 + ((i * 11) % 22);
    const h = 36 + ((i * 29) % 36);
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;
    dummy.position.set(px, h * 0.46 - 4, pz);
    dummy.rotation.set(0, i * 0.85, 0);
    dummy.scale.set(radius, h, radius * 0.92);
    dummy.updateMatrix();
    outerInst.setMatrixAt(i, dummy.matrix);

    if (capIdx < 14 && i % 3 === 0) {
      dummy.position.set(px, h * 0.78 - 3.6, pz);
      dummy.rotation.set(0, i * 0.85, 0);
      dummy.scale.set(radius * 0.34, h * 0.28, radius * 0.32);
      dummy.updateMatrix();
      capInst.setMatrixAt(capIdx++, dummy.matrix);
    }
  }
  outerInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  horizonGroup.add(outerInst, innerInst, capInst);
  scene.add(horizonGroup);

  // 4. Hemisphere + Soft Shadow Sun + Cool Rim Fill
  const hemi = new T.HemisphereLight(atmo.hemiSky, atmo.hemiGround, 1.02);
  const sun = new T.DirectionalLight(atmo.sunColor, atmo.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -32;
  sun.shadow.camera.right = 32;
  sun.shadow.camera.top = 32;
  sun.shadow.camera.bottom = -32;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 110;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 3.5;

  const rim = new T.DirectionalLight("#d4e9fa", 0.44);
  scene.add(hemi, sun, sun.target, rim, rim.target);

  return {
    follow(x, y, z, time = 0) {
      skyMesh.position.set(x, 0, z);
      skyMat.uniforms.time.value = time;
      cloudGroup.position.set(x, 0, z);
      cloudGroup.rotation.y = time * 0.006;
      horizonGroup.position.set(x, 0, z);

      sun.target.position.set(x, y, z);
      sun.position.set(x + shadowLightDir.x * 44, y + shadowLightDir.y * 44, z + shadowLightDir.z * 44);
      rim.target.position.set(x, y, z);
      rim.position.set(x - shadowLightDir.x * 24, y + 10, z - shadowLightDir.z * 24);
    },
    dispose() {
      scene.remove(skyMesh, cloudGroup, horizonGroup, hemi, sun, sun.target, rim, rim.target);
      scene.fog = null;
      scene.environment = null;
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      hemi.dispose();
      sun.dispose();
      rim.dispose();
      envTex.dispose();
      pmrem.dispose();
    },
  };
}
