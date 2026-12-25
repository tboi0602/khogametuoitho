import * as T from "three";
import { seeded } from "../../../logic/levels/seeded";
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
export function buildSky(scene: T.Scene, sunDirection: T.Vector3, route=false) {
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
  const sky = new T.Mesh(dome, domeMat);
  // Draw behind opaque surfaces after their depth is available.
  sky.renderOrder = 100;
  group.add(sky);
  scene.fog = route ? new T.Fog(SCENERY.horizon, 44, 168) : new T.FogExp2(SCENERY.horizon, FOG_DENSITY);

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
  if(route)for(let i=0;i<115;i++){
    const z=rand()*540;
    makeCloud((i%2?-1:1)*(51+rand()*32),z*0.12-10+rand()*22,z,3+rand()*3,0.48,0.1+rand()*0.15);
  }
  // Keep entire banks outside the corridor. Dropping individual lobes at the
  // boundary caused visible popping and wrapping through the level.
  if(route)for(const c of clouds){
    if(c.y>c.z*0.12-15)c.x=(c.x<0?-1:1)*Math.max(56,Math.abs(c.x));
  }
  const initialX=clouds.map(c=>c.x);
  const puffs = new T.InstancedMesh(puff, cloudMat, lumps.length);
  puffs.frustumCulled = false;
  // Lumps only move and scale, so their matrices are written directly.
  const matrices = puffs.instanceMatrix.array;
  const frustum = new T.Frustum(), clip = new T.Matrix4(), sphere = new T.Sphere();
  const placeLumps = (camera: T.Camera) => {
    let visible = 0;
    for (const l of lumps) {
      const c = clouds[l.cloud];
      const x = c.x + l.x, y = c.y + l.y, z = c.z + l.z;
      if(route && Math.abs(z-camera.position.z)>182)continue;
      sphere.center.set(x, y, z);
      sphere.radius = Math.max(l.sx, l.sy, l.sz);
      if (!frustum.intersectsSphere(sphere)) continue;
      const at = visible++ * 16;
      matrices[at] = l.sx;
      matrices[at + 5] = l.sy;
      matrices[at + 10] = l.sz;
      matrices[at + 12] = x;
      matrices[at + 13] = y;
      matrices[at + 14] = z;
      matrices[at + 15] = 1;
    }
    puffs.count = visible;
    puffs.instanceMatrix.needsUpdate = true;
  };
  group.add(puffs);

  const mists = [mistLayer(-11, 260, 0.55, 1.3), mistLayer(-7, 220, 0.3, 7.1)];
  for (const m of mists) group.add(m.mesh);

  scene.add(group);
  let time = 0;
  return {
    update(dt: number, camera: T.PerspectiveCamera) {
      if(route){
        sky.position.copy(camera.position);
        for(const [i,m] of mists.entries())m.mesh.position.set(camera.position.x,Math.max(-12,camera.position.z*0.12-16)-4*i,camera.position.z);
      }
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      time += dt;
      for (let i=0;i<clouds.length;i++) {
        const cloud=clouds[i];
        if(route){cloud.x=initialX[i]+Math.sin(time*cloud.speed*0.15)*6;continue;}
        cloud.x += cloud.speed * dt;
        if (cloud.x > 85) cloud.x = -85;
      }
      placeLumps(camera);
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
