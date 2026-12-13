import * as T from "three";
export function aura() {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `uniform float clock;varying vec2 coord;varying float life;
 void main(){float k=float(gl_InstanceID);
 float u=fract(k*.138+clock*.44);life=4.*u*(1.-u);coord=uv-.5;
 vec4 p=modelViewMatrix*vec4(.63*sin(k*2.4+u),.25+2.*u,.38*cos(k*2.4),1.);
 p.xy+=position.xy*(.44+u);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec2 coord;varying float life;
 void main(){gl_FragColor=vec4(.29,.19,.48,.135*life*(1.-smoothstep(.0,.5,length(coord))));
 #include <colorspace_fragment>
 }`,
  });
  const m = new T.InstancedMesh(new T.PlaneGeometry(), mat, 7);
  m.frustumCulled = false;
  return m;
}
