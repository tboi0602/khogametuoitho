import * as T from "three";
import type { Kit } from "../assets/kit";

/** Sinking gate door: the kit's planked red door with iron straps, centred like its body. */
export function buildDoor(art: Kit, material: T.Material) {
  const mesh = new T.Mesh(art.get("door"), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return new T.Group().add(mesh);
}
