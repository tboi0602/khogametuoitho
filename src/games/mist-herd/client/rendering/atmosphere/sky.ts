import * as T from "three";
import type { MapId } from "../../../logic/maps";
export function sky(map: MapId) {
  const uniforms = {
    zenith: { value: new T.Color() },
    horizon: { value: new T.Color() },
    daylight: { value: 1 },
    dusk: { value: 0 },
    blood: { value: 0 },
    time: { value: 0 },
  };
  const top = new T.Color(
      {
        canyon: 0x4f9fca,
        cove: 0x018ddd,
        oak: 0x218ee5,
        bloom: 0x7c84de,
        snow: 0x508dc9,
        glow: 0x201449,
        mangrove: 0x1f7f8c,
      }[map],
    ),
    duskTop = new T.Color(0x5a3763),
    bloodTop = new T.Color(0x3b1228),
    night = new T.Color(0x101231);
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
    fragmentShader: `varying vec3 dir;
 uniform vec3 horizon,zenith;uniform float time,daylight,dusk,blood;
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 void main(){
 vec3 d=normalize(dir);float h=max(d.y,0.);
 vec3 base=mix(horizon,zenith,smoothstep(.025,.82,h));
 vec2 p=d.xz/(h+.18)*3.6+time*vec2(.021,.005);
 float field=noise(p)*.65+.24*noise(2.5*p)+.11*noise(6.*p);
 float cloud=smoothstep(.53,.66,field)*smoothstep(.04,.29,h);
 vec3 sunDir=normalize(vec3(-14.-dusk*6.,mix(24.,12.,dusk),-9.));
 float sun=max(dot(d,sunDir),0.);
 vec3 orbTint=mix(vec3(.39,.48,.87),mix(vec3(1.,.78,.39),vec3(1.,.42,.18),dusk),daylight);
 orbTint=mix(orbTint,vec3(1.,.18,.22),blood);
 base+=orbTint*(.35*pow(sun,22.)+(1.4+.45*blood)*smoothstep(.996-.002*blood,.997,sun));
 vec3 cloudTint=mix(horizon,mix(vec3(1.28,1.2,1.05),vec3(1.18,.74,.54),dusk),daylight*.84);
 cloudTint=mix(cloudTint,vec3(.82,.26,.34),blood*.6);
 base=mix(base,cloudTint,cloud*.88);
 gl_FragColor=vec4(base,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(100, 28, 14), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return {
    mesh,
    update(
      camera: T.Camera,
      fog: T.Fog,
      t: number,
      dark: number,
      dusk = 0,
      blood = 0,
    ) {
      mesh.position.copy(camera.position);
      uniforms.time.value = t;
      const warmDusk = dusk * (1 - dark);
      uniforms.zenith.value
        .copy(top)
        .lerp(duskTop, warmDusk * 0.78)
        .lerp(bloodTop, blood * 0.75)
        .lerp(night, dark);
      uniforms.horizon.value.copy(fog.color);
      uniforms.daylight.value = (map === "glow" ? 0.17 : 1) * (1 - dark);
      uniforms.dusk.value = warmDusk;
      uniforms.blood.value = blood;
    },
  };
}
