import * as T from "three";
export function aura() {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `uniform float clock;varying vec2 coord;varying float life;varying float ember;
 void main(){float k=float(gl_InstanceID);
 float u=fract(k*.113+clock*.46);life=4.*u*(1.-u);coord=uv-.5;ember=mod(k,3.)<1.?1.:0.;
 vec4 p=modelViewMatrix*vec4(.58*sin(k*2.1+u*1.8),.35+2.3*u,.42*cos(k*2.1),1.);
 p.xy+=position.xy*(.48+u*.85);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec2 coord;varying float life;varying float ember;
 void main(){vec3 col=mix(vec3(.24,.11,.36),vec3(.68,.16,.14),ember*.65);
 float alpha=.17*life*(1.-smoothstep(.0,.5,length(coord)));
 gl_FragColor=vec4(col,alpha);
 #include <colorspace_fragment>
 }`,
  });
  const m = new T.InstancedMesh(new T.PlaneGeometry(), mat, 11);
  m.frustumCulled = false;
  return m;
}
