import * as T from "three";

/**
 * Soft matte clay / vinyl-toy material inspired by Lật Đật's tactile shader:
 * adds a warm wrap glow and self-colored Fresnel rim so characters, raft, and props
 * read soft, dimensional, and playful instead of harsh plastic.
 */
export function clayMaterial(params: T.MeshStandardMaterialParameters = {}, rim = 0.18, warmWrap = false): T.MeshStandardMaterial {
  const material = new T.MeshStandardMaterial({ roughness: 0.74, metalness: 0.02, ...params });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimStrength = { value: rim };
    shader.uniforms.warmWrap = { value: warmWrap ? 1.0 : 0.0 };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float rimStrength;\nuniform float warmWrap;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 viewDir = normalize(vViewPosition);
        float ndv = saturate(dot(normal, viewDir));
        float rimFactor = pow(1.0 - ndv, 2.7);
        float wrap = warmWrap * smoothstep(0.12, 0.75, 1.0 - ndv) * 0.11;
        vec3 warmTint = diffuseColor.rgb * vec3(1.08, 0.95, 0.88);
        totalEmissiveRadiance += warmTint * wrap + diffuseColor.rgb * rimFactor * rimStrength;`,
      );
  };
  material.customProgramCacheKey = () => `ft-clay-${rim}-${warmWrap ? 1 : 0}`;
  return material;
}
