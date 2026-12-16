import * as T from "three";
import { seeded } from "../chunks";

// Uneven courses with a sheared top plane, chipped shoulder and buried base.
export function outcrop(
  seed: number,
  far: boolean,
  slate: number,
  cap: number,
) {
  const rand = seeded(183 + seed * 793);
  const color = new T.Color(slate),
    moss = new T.Color(cap);
  const p: number[] = [],
    colors: number[] = [];
  const sides = far ? 6 : 9;
  const rings = far
    ? [
        [-0.34, 0.95],
        [1.18, 0.98],
        [1.78, 0.64],
      ]
    : [
        [-0.36, 0.93],
        [0.32, 1.04],
        [1.11, 0.99],
        [1.52, 0.87],
        [1.83, 0.61],
      ];
  const verts = rings.map(([h, r], j) =>
    Array.from({ length: sides }, (_, i) => {
      const a =
        (2 * Math.PI * (i + 0.16 * Math.sin(i * 7 + seed) + 0.063 * j)) / sides;
      const radius =
        r * (0.87 + 0.19 * rand() + 0.085 * Math.cos(3 * a + seed));
      const x = Math.cos(a) * radius,
        z = Math.sin(a) * radius;
      const y =
        h +
        0.15 * x -
        0.104 * z +
        (rand() - 0.5) * (j === rings.length - 1 ? 0.072 : 0.21);
      return new T.Vector3(
        x + 0.102 * h * Math.sin(seed + 1),
        y,
        z - 0.076 * h,
      );
    }),
  );
  function face(a: T.Vector3, b: T.Vector3, c: T.Vector3) {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const tone = 0.72 + 0.43 * rand();
    for (const v of [a, b, c]) {
      v.toArray(p, p.length);
      const stain =
        T.MathUtils.smoothstep(normal.y, 0.26, 0.84) *
        T.MathUtils.smoothstep(v.y, 1.2, 1.82);
      color
        .clone()
        .lerp(moss, 0.72 * stain)
        .multiplyScalar(tone * (0.64 + 0.24 * v.y))
        .toArray(colors, colors.length);
    }
  }
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    for (let j = 1; j < rings.length; j++) {
      const lower = verts[j - 1],
        upper = verts[j];
      face(lower[i], upper[i], lower[next]);
      face(lower[next], upper[i], upper[next]);
    }
    const top = verts[verts.length - 1];
    face(top[i], new T.Vector3(0.12, 1.85, -0.11), top[next]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export function grain(material: T.MeshLambertMaterial, scale = 1) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grainScale = { value: scale };
    shader.vertexShader =
      "varying vec3 stonePoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nstonePoint=position;",
      );
    shader.fragmentShader =
      `
 varying vec3 stonePoint;
 uniform float grainScale;
 float mineral(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 float grit(vec2 p){
   vec2 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(mineral(a),mineral(a+vec2(1,0)),f.x),
     mix(mineral(a+vec2(0,1)),mineral(a+vec2(1,1)),f.x),f.y);
 }
 ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec3 axis=abs(cross(dFdx(stonePoint),dFdy(stonePoint)));
 vec2 v=(axis.y>max(axis.x,axis.z)?stonePoint.xz:
   (axis.x>axis.z?stonePoint.zy:stonePoint.xy))*grainScale;
 float pixelSize=length(fwidth(v));
 float fleck=grit(v*9.)-.5;
 float vein=grit(v*vec2(5.,19.)+fleck*.84);
 float chip=(grit(v*137.)-.5)*(1.-smoothstep(.003,.016,pixelSize));
 float fadeGrain=1.-smoothstep(.022,.086,pixelSize);
 diffuseColor.rgb*=1.+.33*fleck+.31*(vein-.5)*fadeGrain+.33*chip;
 diffuseColor.rgb+=vec3(.066,.058,.046)*smoothstep(.76,.95,vein)*fadeGrain;
 `,
      );
  };
}
