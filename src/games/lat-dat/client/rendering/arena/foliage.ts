import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { kitInstances, kitMaterial, type Kit, type KitPiece, type Spot } from "../assets/kit";
import { foliageLayout } from "../../../logic/levels/scenery";

/**
 * Greenery on the islands from the kit: round and tall broadleaf trees, pines,
 * bushes and grass tufts, kept off the lane. One instanced mesh per piece.
 */
export function buildFoliage(level: Level, kit: Kit) {
  const group = new T.Group();
  const material = kitMaterial();
  const lists = foliageLayout(level);
  for (const [name, spots] of Object.entries(lists) as [KitPiece, Spot[]][]) {
    // Tufts are tiny and many: they receive shadows but skip the shadow pass.
    if(!level.route)group.add(kitInstances(kit,name,spots,material,name!=="tuft"));
    else for(let z=-12;z<520;z+=72){
      const chunk=spots.filter(p=>p.z>=z&&p.z<z+72);
      if(chunk.length)group.add(kitInstances(kit,name,chunk,material,name!=="tuft"));
    }
  }
  return { group, dispose: () => { material.dispose(); group.children.forEach((m) => (m as T.InstancedMesh).dispose()); } };
}
