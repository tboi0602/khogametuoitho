import * as T from "three";

export const SHEEN_NONE = 0;
export const SHEEN_SKIN = 1;
export const SHEEN_HAIR = 2;

/**
 * Soft matte "dough" surface for the doll and everything it wears, with a faint self-coloured
 * rim so the figure separates from the hazy background. Standard material (no sheen/clearcoat)
 * keeps it cheap: several dolls with a dozen pieces each.
 */
export function clayMaterial(params: T.MeshStandardMaterialParameters = {}, rim = 0.18, sheen = SHEEN_NONE) {
  const material = new T.MeshStandardMaterial({ roughness: 0.82, metalness: 0, ...params });
  material.userData.rim = rim;
  material.userData.sheen = sheen;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimStrength = { value: rim };
    shader.uniforms.sheenMode = { value: sheen };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float rimStrength;\nuniform float sheenMode;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 viewDir = normalize(vViewPosition);
        float ndv = saturate(dot(normal, viewDir));
        float rimFactor = pow(1.0 - ndv, 2.8);
        if (sheenMode > 1.5) {
          // Stylized Nendoroid/anime angel-ring hair sheen band across the crown & mid-lengths.
          float band = exp(-pow((normal.y - 0.56) * 3.8, 2.0)) * (0.45 + 0.55 * pow(ndv, 1.4));
          vec3 sheenTint = mix(diffuseColor.rgb, vec3(1.0, 0.96, 0.93), 0.55);
          totalEmissiveRadiance += sheenTint * band * 0.24 + diffuseColor.rgb * rimFactor * rimStrength;
        } else if (sheenMode > 0.5) {
          // Warm peachy subsurface wrap so chibi skin glows creamy instead of dull grey in shadows.
          float wrap = smoothstep(0.12, 0.72, 1.0 - ndv) * 0.10;
          vec3 warmGlow = diffuseColor.rgb * vec3(1.08, 0.93, 0.88);
          totalEmissiveRadiance += warmGlow * wrap + diffuseColor.rgb * rimFactor * rimStrength;
        } else {
          totalEmissiveRadiance += diffuseColor.rgb * rimFactor * rimStrength;
        }`,
      );
  };
  material.customProgramCacheKey = () => `lat-dat-clay-${rim}-${sheen}`;
  return material;
}

/** Soft creamy chibi vinyl skin material with warm peachy wrap glow. */
export function skinMaterial(params: T.MeshStandardMaterialParameters = {}) {
  return clayMaterial({ roughness: 0.72, ...params }, 0.16, SHEEN_SKIN);
}

/** Glossy sculpted chibi hair material with stylized angel-ring specular halo. */
export function hairMaterial(params: T.MeshStandardMaterialParameters = {}) {
  return clayMaterial({ roughness: 0.46, ...params }, 0.24, SHEEN_HAIR);
}

/** Soft velvet-matte fabric material for garments. */
export function clothMaterial(params: T.MeshStandardMaterialParameters = {}) {
  return clayMaterial({ roughness: 0.86, ...params }, 0.14, SHEEN_NONE);
}

/** Disposes every geometry and material under `root` (for parts that own their materials). */
export function disposeTree(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: T.Material) => m.dispose());
  });
}
