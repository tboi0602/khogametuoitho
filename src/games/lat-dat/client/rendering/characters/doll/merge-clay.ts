import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Hair, nose, hat and outfit pieces are designed as many small clay meshes, but they never move
 * against the socket that carries them. Drawing each one twice (shadow and scene) is most of what
 * another player costs, so the pieces of a socket are baked into one mesh per side and glow, with
 * colour, roughness, metalness and rim kept per vertex.
 */
type Clay = T.MeshStandardMaterial;

/** `rim` as given to `clayMaterial`, which records it here. */
const rimOf = (material: Clay) => (material.userData.rim as number | undefined) ?? 0;

function mergedMaterial(side: T.Side, emissive: T.Color) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, side, emissive });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 clay;\nflat varying vec3 vClay;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvClay = clay;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nflat varying vec3 vClay;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vClay.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vClay.y;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float rimFactor = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * rimFactor * vClay.z;`,
      );
  };
  material.customProgramCacheKey = () => "lat-dat-clay-merged";
  return material;
}

/** One piece in the socket's frame, indexed, with its material written into its vertices. */
function bake(mesh: T.Mesh, material: Clay) {
  const source = mesh.geometry as T.BufferGeometry;
  const flat = material.flatShading && source.index;
  const geometry = flat ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(geometry.attributes)) if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
  geometry.clearGroups();
  geometry.applyMatrix4(mesh.matrixWorld);
  if (material.flatShading) geometry.computeVertexNormals();
  const count = geometry.attributes.position.count;
  const color = new Float32Array(count * 3), clay = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    material.color.toArray(color, i * 3);
    clay.set([material.roughness, material.metalness, rimOf(material)], i * 3);
  }
  geometry.setAttribute("color", new T.BufferAttribute(color, 3));
  geometry.setAttribute("clay", new T.BufferAttribute(clay, 3));
  if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));
  return geometry;
}

/** Bakes `pieces` (each in the socket's frame, not attached to anything); the inputs stay usable. */
export function mergeClay(pieces: readonly (T.Object3D | null)[]) {
  const batches = new Map<string, { side: T.Side; emissive: T.Color; parts: T.BufferGeometry[] }>();
  for (const piece of pieces) {
    if (!piece) continue;
    piece.updateMatrixWorld(true);
    piece.traverse((object) => {
      if (!(object instanceof T.Mesh)) return;
      const material = object.material as Clay;
      const key = `${material.side}:${material.emissive.getHex()}`;
      let batch = batches.get(key);
      if (!batch) batches.set(key, batch = { side: material.side, emissive: material.emissive.clone(), parts: [] });
      batch.parts.push(bake(object, material));
    });
  }
  const group = new T.Group();
  for (const { side, emissive, parts } of batches.values()) {
    const mesh = new T.Mesh(mergeGeometries(parts), mergedMaterial(side, emissive));
    parts.forEach((part) => part.dispose());
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}
