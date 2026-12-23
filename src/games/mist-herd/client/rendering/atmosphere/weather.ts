import * as T from "three";
import type { MapId } from "../../../logic/maps";
import { seeded } from "../arena/chunks";
import type { Tier } from "../quality/tiers";
export function weather(map: MapId) {
  const random = seeded(915),
    count =
      map === "snow"
        ? 1600
        : map === "oak"
          ? 340
          : map === "mangrove"
            ? 460
            : 590;
  const g = new T.BufferGeometry(),
    data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++)
    data.set([random() * 80 - 40, random() * 8, random() * 80 - 40], i * 3);
  g.setAttribute("position", new T.BufferAttribute(data, 3));
  const uniforms = {
    time: { value: 0 },
    glow: { value: map === "glow" ? 1 : 0 },
    color: {
      value: new T.Color(
        {
          canyon: 0xffb266,
          cove: 0xffefaa,
          oak: 0xffe994,
          bloom: 0xff97b4,
          snow: 0xf3fcff,
          glow: 0xb6ff78,
          mangrove: 0xd8f59a,
        }[map],
      ),
    },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: map === "glow" ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `uniform float time,glow;varying float rotation,fade;
 void main(){vec3 p=position;rotation=p.z+time*1.6;
 p.x+=sin(time*.83+p.z)*.88;p.z+=cos(time+p.x)*.49;
 p.y=mix(mod(p.y-time*(.6+.16*sin(p.x)),8.),1.47+.89*sin(time+p.z),glow);
 vec4 eye=modelViewMatrix*vec4(p,1.);
 fade=(1.-smoothstep(12.,31.,-eye.z))*mix(.85,.51+.43*cos(rotation),glow);
 gl_Position=projectionMatrix*eye;gl_PointSize=clamp((64.+77.*glow)/max(1.,-eye.z),1.,31.);}`,
    fragmentShader: `uniform vec3 color;varying float rotation,fade;
 void main(){vec2 p=gl_PointCoord-.5;
 ${map === "bloom" || map === "oak" ? "p=mat2(cos(rotation),sin(rotation),-sin(rotation),cos(rotation))*p;p.y*=1.78;" : ""}
 gl_FragColor=vec4(color,fade*(1.-smoothstep(.13,.5,length(p))));
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Points(g, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(t: number, tier: Tier) {
      uniforms.time.value = t;
      g.setDrawRange(0, tier === "low" ? Math.floor(count * 0.42) : count);
    },
  };
}
