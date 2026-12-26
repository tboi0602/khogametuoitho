import { clayMaterial } from "../material";

// The mark is part of the bare torso, so it must deform with the actual
// skin on both body meshes. Use bind coordinates before the bones move.
export function vestSkin() {
  const material = clayMaterial({ vertexColors: true });
  const clay = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    clay.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float trunk;\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = vec3(position.xy, position.z * trunk);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 p = abs(vRest.xy - vec2(0.,1.313));
        float stripe = abs(p.x - p.y * .744);
        float width = .022 * (1. - smoothstep(.051,.164,p.y));
        float edge = max(.001, fwidth(stripe) * .55);
        float scar = (1. - smoothstep(width-edge,width+edge,stripe))
          * (1. - smoothstep(.125,.154,p.y)) * step(.11,vRest.z);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.57,.28,.23), scar);`,
      );
  };
  material.customProgramCacheKey = () => "lat-dat-vest-skin";
  return material;
}
