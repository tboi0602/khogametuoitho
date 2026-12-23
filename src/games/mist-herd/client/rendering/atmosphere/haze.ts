import * as T from "three";
import { tiers, type Tier } from "../quality/tiers";
// One set of soft billboards for drifting mist, one for diagonal sun shafts.
function layer(shaft: boolean) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: shaft ? T.AdditiveBlending : T.NormalBlending,
    uniforms: {
      alpha: { value: 0 },
      tint: { value: new T.Color(shaft ? 0xffdf8b : 0xacc8ef) },
    },
    vertexShader: `varying vec2 coord;varying float fall;
 void main(){
 coord=uv-.5;vec4 eye=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 fall=smoothstep(1.,7.,-eye.z)*(1.-smoothstep(19.,39.,-eye.z));
 eye.xy+=${shaft ? "vec2(position.x*1.74-position.y*4.5,position.y*9.)" : "position.xy*vec2(13.,1.14)"};
 gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `varying vec2 coord;varying float fall;uniform float alpha;uniform vec3 tint;
 void main(){gl_FragColor=vec4(tint,fall*alpha*(1.-smoothstep(.04,.5,length(coord))));
 #include <colorspace_fragment>
 }`,
  });
  const m = new T.InstancedMesh(new T.PlaneGeometry(), mat, shaft ? 24 : 40);
  m.frustumCulled = false;
  m.renderOrder = 4;
  return m;
}
export function haze() {
  const mist = layer(false),
    rays = layer(true),
    matrix = new T.Matrix4(),
    group = new T.Group();
  const dayMist = new T.Color(0xacc8ef),
    duskMist = new T.Color(0xe8a482),
    nightMist = new T.Color(0x7c86b8),
    dayRays = new T.Color(0xffdf8b),
    duskRays = new T.Color(0xff8e4b);
  group.add(mist, rays);
  return {
    group,
    update(t: number, tier: Tier, dark: number, dusk = 0) {
      group.visible = tiers[tier].mist;
      if (!group.visible) return;
      const warmDusk = dusk * (1 - dark);
      rays.visible = tier === "high" && dark < 0.98;
      mist.material.uniforms.alpha.value =
        0.089 + 0.025 * warmDusk + 0.049 * dark;
      mist.material.uniforms.tint.value
        .copy(dayMist)
        .lerp(duskMist, warmDusk * 0.85)
        .lerp(nightMist, dark * 0.65);
      rays.material.uniforms.alpha.value =
        (0.095 + 0.03 * warmDusk) * (1 - dark);
      rays.material.uniforms.tint.value
        .copy(dayRays)
        .lerp(duskRays, warmDusk * 0.85);
      for (const layer of [mist, rays])
        if (layer.visible) {
          for (let i = 0; i < layer.count; i++) {
            matrix.makeTranslation(
              35 * Math.sin(i * 12.56 + 1.53 * i) + Math.sin(i + t * 0.22) * 2,
              layer === mist ? 0.49 : 4,
              35 * Math.cos(i * 2.33 + layer.count),
            );
            layer.setMatrixAt(i, matrix);
          }
          layer.instanceMatrix.needsUpdate = true;
        }
    },
  };
}
