import * as T from "three";
import type { Wing } from "../../../logic/levels/cloud-isle";
import { castInstancedShadow } from "../shadow-materials";
import { flyingGear } from "./cloud-gear";
import type { Kit } from "./props";

/**
 * Every kite, parasol and glider on the route. Racks hold dozens of copies of three models, so each
 * model is one instanced mesh that follows plain nodes, which take the physics poses.
 */
export function sailFleet(kit: Kit) {
  const group = new T.Group();
  // Sails never push the camera in (see camera-rig.ts).
  group.userData.sail = true;
  const nodes = new Map<Wing, T.Group[]>();
  const meshes = new Map<Wing, T.InstancedMesh>();
  // Machines draw `kit.gear` on plain meshes, which needs another shader than instances do.
  const material = kit.gear.clone();

  function build(wing: Wing, copies: T.Group[]) {
    const model = flyingGear(kit, wing).children[0] as T.Mesh;
    const mesh = new T.InstancedMesh(model.geometry, material, copies.length);
    mesh.castShadow = mesh.receiveShadow = true;
    // Copies are spread over the whole route; `update` leaves out the hidden ones.
    mesh.frustumCulled = false;
    castInstancedShadow(mesh);
    group.add(mesh);
    meshes.set(wing, mesh);
    return mesh;
  }

  return {
    group,
    node(wing: Wing) {
      const node = new T.Group();
      nodes.set(wing, [...nodes.get(wing) ?? [], node]);
      return node;
    },
    /** Copies the visible nodes' world transforms, which must be up to date. */
    update() {
      for (const [wing, copies] of nodes) {
        const mesh = meshes.get(wing) ?? build(wing, copies);
        let count = 0;
        for (const node of copies) if (node.visible) mesh.setMatrixAt(count++, node.matrixWorld);
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      material.dispose();
      for (const mesh of meshes.values()) mesh.dispose();
    },
  };
}
