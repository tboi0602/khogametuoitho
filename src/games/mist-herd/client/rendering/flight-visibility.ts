import * as T from "three";
import { lodge } from "../../logic/forest";
import { duration, morphEnd, warningEnd } from "../../logic/transformation";

// Clip only nearby scenery on this client. Screen-door fading avoids sorting
// large transparent tree meshes and leaves character materials untouched.
export function flightVisibility(land: T.Object3D, cabin: T.Group) {
  const treeCut = { value: 0 },
    houseCut = { value: 0 };
  function bind(mesh: T.Mesh, cut: typeof treeCut) {
    const material = mesh.material;
    if (!(material instanceof T.Material)) return;
    const previous = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "-flight";
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer);
      shader.uniforms.flightCut = cut;
      shader.fragmentShader =
        "uniform float flightCut;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `
     #include <clipping_planes_fragment>
     if(flightCut>0.){
       float viewDepth=1./gl_FragCoord.w;
       float coverage=smoothstep(flightCut*.48,flightCut,viewDepth);
       float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
       if(coverage<=grain) discard;
     }
    `,
        );
    };
  }
  land.traverse((o) => {
    if (o instanceof T.Mesh) bind(o, treeCut);
  });
  cabin.traverse((o) => {
    if (o instanceof T.Mesh) bind(o, houseCut);
  });
  return (position: T.Vector3, age: number, active: boolean) => {
    const u = active
      ? T.MathUtils.smoothstep(age, 0, warningEnd) *
        (1 - T.MathUtils.smoothstep(age, morphEnd, duration))
      : 0;
    const travel = 4 * u * (1 - u);
    treeCut.value = 4.8 * travel + 1.35 * u;
    const wallDistance = Math.max(
      Math.abs(position.x - lodge.x) - 3.6,
      Math.abs(position.z - lodge.z) - 3,
    );
    houseCut.value =
      treeCut.value +
      13 * travel * (1 - T.MathUtils.smoothstep(wallDistance, 0, 3));
  };
}
