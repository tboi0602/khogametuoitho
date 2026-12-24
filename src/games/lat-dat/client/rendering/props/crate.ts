import * as T from "three";
import type { Kit } from "../assets/kit";

/** Pushable crate: the kit's slatted wooden crate (modelled at the physics size, centred). */
export function buildCrate(art: Kit, material: T.Material) {
  const mesh = new T.Mesh(art.get("crate"), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return new T.Group().add(mesh);
}
