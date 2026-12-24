import * as T from "three";
import { seeded } from "./noise";
import { SCENERY } from "./palette";

/** Exponential fog: the far ruins fade to the horizon colour over 100–250 m. */
const FOG_DENSITY = 0.0062;

/** Soft drifting mist: a big horizontal sheet, densest in the middle, with slowly moving noise. */
function mistLayer(y: number, size: number, opacity: number, seed: number) {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: T.DoubleSide,
    uniforms: { time: { value: 0 }, color: { value: new T.Color(SCENERY.haze) }, opacity: { value: opacity }, seed: { value: seed } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float time; uniform vec3 color; uniform float opacity; uniform float seed; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 p = vUv * 9.0 + vec2(time * 0.02, time * 0.012);
        float n = noise(p) * 0.6 + noise(p * 2.3 + 4.0) * 0.4;
        float edge = 1.0 - smoothstep(0.25, 0.5, length(vUv - 0.5));
        gl_FragColor = vec4(color, opacity * edge * smoothstep(0.25, 0.85, n));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material);
  mesh.position.set(0, y, 25);
  mesh.renderOrder = -1;
  return { mesh, material };
}

/**
 * Pale grey-blue sky with a faint sun glow, a sea of clouds below the islands with haze
 * drifting over it, and slow clouds around. Cloud lumps are one instanced mesh.
 */
export function buildSky(scene: T.Scene, sunDirection: T.Vector3) {
  const group = new T.Group();
  const dome = new T.SphereGeometry(450, 32, 16);
  const domeMat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new T.Color(SCENERY.sky) }, horizon: { value: new T.Color(SCENERY.horizon) }, bottom: { value: new T.Color(SCENERY.haze) },
      sun: { value: sunDirection.clone().normalize() },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sun; varying vec3 vDir;
      void main(){
        float h = vDir.y;
        vec3 col = h > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.75, h), 0.8)) : mix(horizon, bottom, smoothstep(0.0, -0.4, h));
        float s = max(dot(vDir, sun), 0.0);
        col += vec3(1.0, 0.96, 0.88) * (pow(s, 800.0) * 0.9 + pow(s, 10.0) * 0.12);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  group.add(new T.Mesh(dome, domeMat));
  scene.fog = new T.FogExp2(SCENERY.horizon, FOG_DENSITY);

  type Lump = { cloud: number; x: number; y: number; z: number; sx: number; sy: number; sz: number };
  type Cloud = { x: number; y: number; z: number; speed: number };
  const rand = seeded(7);
  const clouds: Cloud[] = [];
  const lumps: Lump[] = [];
  const makeCloud = (x: number, y: number, z: number, size: number, flat: number, speed: number) => {
    const index = clouds.push({ x, y, z, speed }) - 1;
    const count = 3 + Math.floor(rand() * 4);
    for (let j = 0; j < count; j++) {
      const s = size * (0.6 + rand() * 0.6) * (j === Math.floor(count / 2) ? 1.35 : 1);
      lumps.push({ cloud: index, x: (j - count / 2) * size * 0.95, y: (rand() - 0.3) * size * 0.35, z: (rand() - 0.5) * size * 0.9, sx: s * 1.25, sy: s * flat, sz: s });
    }
  };
  // Cloud sea under the islands.
  for (let i = 0; i < 48; i++) makeCloud((rand() - 0.5) * 160, -16 - rand() * 6, -40 + rand() * 160, 3 + rand() * 3, 0.55, 0.1 + rand() * 0.15);
  // Drifting clouds at island height, kept off the path.
  for (let i = 0; i < 22; i++) {
    let x = (rand() - 0.5) * 120;
    if (Math.abs(x) < 18) x += Math.sign(x || 1) * 20;
    makeCloud(x, -2 + rand() * 22, -20 + rand() * 110, 1.6 + rand() * 2, 0.7, 0.25 + rand() * 0.35);
  }

  // Low-detail puffs: a few hundred of them, soft enough under fog and emissive white.
  const puff = new T.IcosahedronGeometry(1, 1);
  const cloudMat = new T.MeshLambertMaterial({ color: "#ffffff", emissive: "#f4f7fa", emissiveIntensity: 0.38 });
  const puffs = new T.InstancedMesh(puff, cloudMat, lumps.length);
  puffs.frustumCulled = false;
  const o = new T.Object3D();
  const placeLumps = () => {
    lumps.forEach((l, i) => {
      const c = clouds[l.cloud];
      o.position.set(c.x + l.x, c.y + l.y, c.z + l.z);
      o.scale.set(l.sx, l.sy, l.sz);
      o.updateMatrix();
      puffs.setMatrixAt(i, o.matrix);
    });
    puffs.instanceMatrix.needsUpdate = true;
  };
  placeLumps();
  group.add(puffs);

  const mists = [mistLayer(-11, 260, 0.55, 1.3), mistLayer(-7, 220, 0.3, 7.1)];
  for (const m of mists) group.add(m.mesh);

  scene.add(group);
  let time = 0;
  return {
    update(dt: number) {
      time += dt;
      for (const cloud of clouds) {
        cloud.x += cloud.speed * dt;
        if (cloud.x > 85) cloud.x = -85;
      }
      placeLumps();
      for (const m of mists) m.material.uniforms.time.value = time;
    },
    dispose() {
      scene.remove(group);
      scene.fog = null;
      dome.dispose();
      domeMat.dispose();
      puff.dispose();
      cloudMat.dispose();
      puffs.dispose();
      for (const m of mists) { m.mesh.geometry.dispose(); m.material.dispose(); }
    },
  };
}
