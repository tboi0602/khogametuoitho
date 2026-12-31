import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Hair, nose, hat and outfit pieces are designed as many small clay meshes, but they never move
 * against the socket that carries them. Drawing each one twice (shadow and scene) is most of what
 * another player costs, so the pieces of a socket are baked into one mesh per side and glow, with
 * colour, roughness, metalness, rim and sheen mode kept per vertex.
 */
type Clay = T.MeshStandardMaterial;

/** `rim` and `sheen` as given to `clayMaterial`, which records them here. */
const rimOf = (material: Clay) => (material.userData.rim as number | undefined) ?? 0;
const sheenOf = (material: Clay) => (material.userData.sheen as number | undefined) ?? 0;

function mergedMaterial(side: T.Side, emissive: T.Color) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, side, emissive });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 clay;\nflat varying vec4 vClay;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvClay = clay;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nflat varying vec4 vClay;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vClay.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vClay.y;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 viewDir = normalize(vViewPosition);
        float ndv = saturate(dot(normal, viewDir));
        float rimFactor = pow(1.0 - ndv, 2.8);
        if (vClay.w > 1.5) {
          float band = exp(-pow((normal.y - 0.56) * 3.8, 2.0)) * (0.45 + 0.55 * pow(ndv, 1.4));
          vec3 sheenTint = mix(diffuseColor.rgb, vec3(1.0, 0.96, 0.93), 0.55);
          totalEmissiveRadiance += sheenTint * band * 0.24 + diffuseColor.rgb * rimFactor * vClay.z;
        } else if (vClay.w > 0.5) {
          float wrap = smoothstep(0.12, 0.72, 1.0 - ndv) * 0.10;
          vec3 warmGlow = diffuseColor.rgb * vec3(1.08, 0.93, 0.88);
          totalEmissiveRadiance += warmGlow * wrap + diffuseColor.rgb * rimFactor * vClay.z;
        } else {
          totalEmissiveRadiance += diffuseColor.rgb * rimFactor * vClay.z;
        }`,
      );
  };
  material.customProgramCacheKey = () => "lat-dat-clay-merged-v2";
  return material;
}

/** One piece in the socket's frame, indexed, with its material written into its vertices. */
function bake(mesh: T.Mesh, material: Clay) {
  const source = mesh.geometry as T.BufferGeometry;
  const flat = material.flatShading && source.index;
  const geometry = flat ? source.toNonIndexed() : source.clone();
  const hasVertexColor = Boolean(material.vertexColors && geometry.attributes.color);
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position" && name !== "normal" && !(hasVertexColor && name === "color")) {
      geometry.deleteAttribute(name);
    }
  }
  geometry.clearGroups();
  geometry.applyMatrix4(mesh.matrixWorld);
  if (material.flatShading) geometry.computeVertexNormals();
  const count = geometry.attributes.position.count;
  const color = new Float32Array(count * 3), clay = new Float32Array(count * 4);
  const srcColor = hasVertexColor ? geometry.attributes.color : null;
  const sheen = sheenOf(material);
  for (let i = 0; i < count; i++) {
    if (srcColor) {
      // Negative r channel signals an absolute accent color (e.g. ribbon) stored as (-r, g, b) vs hair-tinted vertices.
      const cr = srcColor.getX(i), cg = srcColor.getY(i), cb = srcColor.getZ(i);
      if (cr < 0) {
        color.set([-cr - 1, cg, cb], i * 3);
        clay.set([0.75, 0, 0.14, 0], i * 4);
      } else {
        color.set([material.color.r * cr, material.color.g * cg, material.color.b * cb], i * 3);
        clay.set([material.roughness, material.metalness, rimOf(material), sheen], i * 4);
      }
    } else {
      material.color.toArray(color, i * 3);
      clay.set([material.roughness, material.metalness, rimOf(material), sheen], i * 4);
    }
  }
  geometry.setAttribute("color", new T.BufferAttribute(color, 3));
  geometry.setAttribute("clay", new T.BufferAttribute(clay, 4));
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
