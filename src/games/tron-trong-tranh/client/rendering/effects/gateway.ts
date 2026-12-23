import * as T from "three";
import { gatewayZ } from "../../../logic/lobby";

export function gateway(parent: T.Group) {
  const group = new T.Group();
  group.position.set(0, 1.23, gatewayZ);
  parent.add(group);
  const field = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    side: T.DoubleSide,
    vertexShader: `varying vec2 coord;
   void main(){coord=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 coord;uniform float clock;
   void main(){
     float r=length(coord);
     float a=atan(coord.y,coord.x);
     float wave=sin(a*4.+r*14.-clock*4.);
     float arc=.5+.5*sin(27.*r-3.*a+3.*wave-clock*6.);
     vec3 blue=mix(vec3(.028,.014,.19),vec3(.015,.48,.9),arc*.55+r*.28);
     blue+=vec3(.24,.8,.95)*(pow(r,8.)+pow(max(0.,1.-r),4.));
     blue+=vec3(.5,.44,.87)*pow(arc,8.)*.47;
     gl_FragColor=vec4(blue,1.);
     #include <colorspace_fragment>
   }`,
  });
  group.add(new T.Mesh(new T.CircleGeometry(1, 96), field));
  const rim = new T.MeshBasicMaterial({ color: 0xb1ffff });
  const sparks = new T.Group();
  const brass = new T.MeshBasicMaterial({ color: 0xffd083 });
  for (const r of [1, 1.09, 1.17])
    group.add(
      new T.Mesh(
        new T.TorusGeometry(r, r === 1 ? 0.024 : 0.009, 6, 96),
        r === 1 ? rim : brass,
      ),
    );
  const diamond = new T.OctahedronGeometry(0.046);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const gem = new T.Mesh(diamond, i % 3 ? rim : brass);
    gem.position.set(1.13 * Math.cos(a), 1.13 * Math.sin(a), 0);
    gem.rotation.z = a;
    gem.scale.x = i % 3 ? 1 : 2.5;
    sparks.add(gem);
  }
  group.add(sparks);
  const aura = new T.PointLight(0x38eaff, 5, 4);
  aura.position.z = 0.55;
  group.add(aura);
  return (elapsed: number, now: number, idle = false) => {
    group.visible = idle || elapsed > 0;
    if (!group.visible) return;
    const open = 0.96 + 0.04 * T.MathUtils.smoothstep(elapsed, 0, 0.82);
    group.scale.set(open * 1.25, 0.02 + open * 1.29, 1);
    field.uniforms.clock.value = now;
    sparks.rotation.z = now * 0.56;
    aura.intensity = 6 * open;
  };
}
