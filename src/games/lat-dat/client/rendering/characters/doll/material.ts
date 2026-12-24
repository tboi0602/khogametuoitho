import * as T from "three";

/**
 * Soft matte "dough" surface for the doll and everything it wears, with a faint self-coloured
 * rim so the figure separates from the hazy background. Standard material (no sheen/clearcoat)
 * keeps it cheap: several dolls with a dozen pieces each.
 */
export function clayMaterial(params: T.MeshStandardMaterialParameters = {}, rim = 0.18) {
  const material = new T.MeshStandardMaterial({ roughness: 0.82, metalness: 0, ...params });
  material.userData.rim = rim;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimStrength = { value: rim };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float rimStrength;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float rimFactor = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * rimFactor * rimStrength;`,
      );
  };
  material.customProgramCacheKey = () => `lat-dat-clay-${rim}`;
  return material;
}

/** Disposes every geometry and material under `root` (for parts that own their materials). */
export function disposeTree(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: T.Material) => m.dispose());
  });
}
