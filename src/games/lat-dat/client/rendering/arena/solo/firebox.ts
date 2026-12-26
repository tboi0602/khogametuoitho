import * as T from "three";
import { ENGINE_Z, FIREBOX } from "../../../../logic/solo/maps/train";
import type { Shapes } from "../../solid-shapes";

const iron = "#253440", copper = "#dc7131", brass = "#ffbe4d";
const { depth, height, halfWidth: w, danger } = FIREBOX;
const z = ENGINE_Z;

/** A walk-in brick chamber. The grate starts at the lethal line, leaving
 * a stone threshold between the scoring plane and the fire. */
export function firebox(s: Shapes) {
  const sideWidth = 4.45 - w;
  for (const side of [-1, 1]) {
    const x = side * (w + sideWidth / 2);
    s.box("#137878", sideWidth, 2.88, 3.2, x, 1.44, z + 1.6);
    s.box(iron, 0.36, 3.26, 0.38, side * (w + 0.15), 1.61, z - 0.11);
    s.box(brass, 0.095, height + 0.08, 0.42, side * w, height / 2, z - 0.14);
    s.box(copper, 0.055, height, depth, side * w, height / 2, z + depth / 2);
    for (let i = 0; i < 6; i++) {
      s.add(new T.CylinderGeometry(0.061, 0.061, 0.049, 8).rotateX(Math.PI / 2), brass,
        side * (w + 0.19), 0.27 + i * 0.51, z - 0.32);
    }
    for (let row = 0; row < 8; row++) for (let i = 0; i < 5; i++) {
      const color = ["#512c28", "#70322a", "#96362a", "#c14a22", "#e46521"][i];
      s.box(color, 0.098, 0.339, 0.583, side * (w - 0.019), row * 0.36 + 0.18, z + i * 0.6 + 0.3);
    }
  }
  s.box(iron, 4.39, 0.49, 0.4, 0, height + 0.211, z - 0.096);
  s.box(brass, w * 2 + 0.1, 0.103, 0.427, 0, height, z - 0.138);
  s.box("#602622", w * 2, 0.14, depth, 0, height + 0.056, z + depth / 2);
  s.box("#ff7622", w * 2, height, 0.2, 0, height / 2, z + depth + 0.1);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 6; col++) {
    s.box(row > 5 ? "#642826" : "#a1351b", 0.59, 0.341, 0.09,
      (col - 2.5) * 0.61, row * 0.36 + 0.18, z + depth - 0.025);
  }
  s.box("#45363a", w * 2, 0.052, depth + 0.36, 0, 0.024, z + depth / 2 - 0.18);
  for (let i = -7; i <= 7; i++) {
    s.box(iron, 0.119, 0.065, depth, i * 0.23, 0.064, z + depth / 2);
    s.box(brass, 0.14, 0.015, 0.135, i * 0.23, 0.107, z + danger - 0.09, -0.3);
  }
  for (let i = 0; i < 54; i++) {
    s.add(new T.DodecahedronGeometry(0.12 + (i % 4) * 0.03).scale(1, 0.67, 1),
      ["#ea481d", "#ffbd23", "#8f271d", "#ff8124"][i % 4], Math.sin(i * 17) * 1.52,
      0.141 + (i % 3) * 0.029, z + danger + 0.15 + ((i * 29) % 53) / 45);
  }
}

// Three bowed layers of turbulent flame share a single geometry and clock.
// Upward advection, curling tips and the hot core move at different speeds.
export function furnaceFire(group: T.Group) {
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false,
    uniforms: { time: clock },
    vertexShader: `
      attribute float layer;
      varying vec2 vUv;
      varying float band;
      uniform float time;
      void main() {
        vUv = uv; band = layer;
        vec3 p = position;
        p.z += 0.13 * sin(4.0*p.x + uv.y*4.0 - time*3.6 + band) * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 vUv;
      varying float band;
      float hash(vec2 p) {
        vec3 p3 = fract(p.xyx * vec3(.1031,.1030,.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main(){
        float t = time * (1.54 + .15 * band);
        vec2 st = vUv;
        float y = st.y, x = st.x;
        float edge = smoothstep(.0,.088,min(x,1.-x));
        float lift = noise(vec2(x*5.+band*9.,y*2.4-t));
        x += y * (.24*(lift-.5) + .046*sin(10.*y-2.6*t+band));
        vec2 flow = vec2(x*9.+band*17., y*3.7-t*1.68);
        float tongues = .53*noise(flow) + .23*noise(2.15*flow+lift) + .24*lift;
        float heat = (tongues-.42)*1.25 + .57 - y*(.89+.2*band)
                   - .14*pow(abs(2.*x-1.),4.) + .045*sin(t*3.2+band);
        float alpha = smoothstep(-.055,.052,heat) * edge * (1.-smoothstep(.86,1.,y));
        float glow = exp(-y*3.3)*edge;
        vec3 fire = mix(vec3(1.,.055,.003), vec3(1.,.40,.012), smoothstep(-.03,.14,heat));
        fire = mix(fire, vec3(1.,.89,.12), smoothstep(.115,.33,heat));
        fire = mix(fire, vec3(1.,1.,.81), smoothstep(.34,.72,heat));
        float a = max(alpha, glow*.52);
        if (a<.006) discard;
        gl_FragColor = vec4(fire,a);
      }`,
  });
  material.forceSinglePass = true;
  const geometry = new T.BufferGeometry();
  const xyz: number[] = [], uv: number[] = [], band: number[] = [], indices: number[] = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j <= 8; j++) for (let i = 0; i <= 16; i++) {
    const x = i / 8 - 1, y = j / 8;
    const n = band.length;
    xyz.push(x * (w - 0.05), 0.1 + y * (height - 0.21), z + 2.64 - 0.57 * k + 0.19 * x*x);
    uv.push(i / 16, y);
    band.push(k);
    if (i && j) indices.push(n-18,n-1,n-17,n-1,n,n-17);
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("layer", new T.Float32BufferAttribute(band, 1));
  geometry.setIndex(indices);
  const fire = new T.Mesh(geometry, material);
  const sparks = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({
    color: "#fff098", toneMapped: false,
  }), 32);
  sparks.frustumCulled = false;
  const light = new T.PointLight("#ff681a", 8, 5.6, 1.4);
  light.position.set(0, 1.23, z + 1.44);
  group.add(fire, sparks, light);
  const matrix = new T.Matrix4();
  return {
    advance(t: number) {
      clock.value = t;
      light.intensity = 11 + 1.5 * Math.sin(t * 11.45) + 1.36 * Math.sin(t * 6.92);
      for (let i = 0; i < sparks.count; i++) {
        const phase = (t * (0.45 + (i % 7) * 0.06) + i * 0.38197) % 1;
        const x = Math.sin(i * 19.85) * 1.4 + Math.sin(t * 4.2 + i) * 0.13;
        const size = 0.032 * Math.sin(Math.PI * phase);
        sparks.setMatrixAt(i, matrix.makeScale(size, size * 1.86, size)
          .setPosition(x, 0.32 + phase * 2.49, z + 1.26 + Math.sin(i) * 0.48 - phase * 0.47));
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
    dispose: () => sparks.dispose(),
  };
}
