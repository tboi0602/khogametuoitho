import * as T from "three";

/**
 * Three draws every shadow with one built-in depth material, and resolves its shader again each
 * time it goes from a plain mesh to an instanced or skinned one and back. Giving those meshes
 * their own depth material, otherwise the same as the built-in one, keeps every shader in place.
 */
export function shadowMaterial() {
  return new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
}

/** The material is freed together with the mesh. */
export function castInstancedShadow(mesh: T.InstancedMesh) {
  const material = mesh.customDepthMaterial = shadowMaterial();
  mesh.addEventListener("dispose", () => material.dispose());
}
