import * as T from "three";
import type { Kit } from "../assets/kit";

/** Heavy block for the pressure pad: the kit's banded blue weight with an iron handle, centred. */
export function buildWeight(art: Kit, material: T.Material) {
  const mesh = new T.Mesh(art.get("weight"), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return new T.Group().add(mesh);
}
