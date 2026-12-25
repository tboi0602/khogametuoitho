import * as T from "three";
import type { Block, Level } from "../../../logic/levels/cloud-isle";
import { kitMaterial, plain, mergedSlices, placed, transform, type Kit, type KitPiece } from "../assets/kit";
import { kitSizes } from "../assets/kit-sizes";

/**
 * Built structures from the kit: the stone gate (masonry piers and an arched lintel with
 * merlons) and the wooden swing frame (posts on stone footings, a beam with rope lashings).
 * The kit models them at the level's own sizes, standing on their base, so each sits exactly
 * in its collision box. A block of another size gets the nearest piece stretched to fit.
 * Everything is merged into a few vertex-coloured meshes along the route.
 */

function piece(block: Block, sizes: ReturnType<typeof kitSizes>): [KitPiece, readonly number[]] {
  if (block.tone === "wood") return block.size[1] >= block.size[0] ? ["post", sizes.post] : ["beam", sizes.beam];
  return block.size[1] < 2 ? ["gate_lintel", sizes.gateLintel] : ["gate_pier", sizes.gatePier];
}

export function buildArchitecture(level: Level, kit: Kit) {
  const group = new T.Group();
  const sizes = kitSizes(level);
  const parts: T.BufferGeometry[] = [];
  for (const block of level.blocks) {
    if (block.tone === "grass") continue;
    if(block.paint){
      const base=new T.BoxGeometry(...block.size);
      parts.push(plain(base,block.paint).rotateX(block.pitch??0).rotateY(block.yaw??0).translate(...block.at));
      base.dispose();
      continue;
    }
    const [name, model] = piece(block, sizes);
    const [x, y, z] = block.at;
    const [w, h, d] = block.size;
    parts.push(placed(kit, name, transform(x, y - h / 2, z, 0, w / model[0], h / model[1], d / model[2])));
  }
  const geometry = mergedSlices(parts);
  const material = kitMaterial();
  for (const slice of geometry) {
    const mesh = new T.Mesh(slice, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, dispose: () => { geometry.forEach((slice) => slice.dispose()); material.dispose(); } };
}
