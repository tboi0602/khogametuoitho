import { machinery } from "./cloud-gear";
import { sailFleet } from "./sail-fleet";
import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { kitMaterial, type Kit as Art } from "../assets/kit";
import { buildCrate } from "./crate";
import { buildWeight } from "./weight";
import { buildSwing } from "./swing";
import { buildDoor } from "./door";
import { buildCrossings } from "./crossing";
import { buildPad } from "./pad";

/** Tracks what a prop allocates so the whole layer frees it in one go. */
export type Kit = {
  mesh(geometry: T.BufferGeometry, material: T.Material): T.Mesh;
  material(params: T.MeshStandardMaterialParameters): T.MeshStandardMaterial;
  /** Painted in the vertices; shared by all flying gear and machines. */
  gear: T.MeshStandardMaterial;
};

/**
 * Meshes for the moving things, in the snapshot order of `buildLevel` (level props, swing, door),
 * each origin matching its physics body, plus the pressure pad. Only assembles the layer;
 * each prop's look lives in its own module and uses the strong `INTERACTIVE` colours.
 * Crate, weight and door are baked kit pieces; their geometry belongs to the model cache.
 */
export function buildProps(level: Level, art: Art) {
  const group = new T.Group();
  const baked = kitMaterial();
  const gear = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: T.DoubleSide });
  const disposables: { dispose(): void }[] = [baked, gear];
  const kit: Kit = {
    gear,
    mesh(geometry, material) {
      disposables.push(geometry);
      const out = new T.Mesh(geometry, material);
      out.castShadow = out.receiveShadow = true;
      return out;
    },
    material(params) {
      const m = new T.MeshStandardMaterial(params);
      disposables.push(m);
      return m;
    },
  };

  const sails = sailFleet(kit);
  disposables.push(sails);
  const nodes: T.Group[] = level.props.map((spec) => spec.wing ? sails.node(spec.wing) : (spec.tone === "crate" ? buildCrate(art, baked) : buildWeight(art, baked)));
  nodes.push(buildSwing(kit, level.swing), buildDoor(art, baked));
  const crossings = buildCrossings(level,kit,group,nodes);
  disposables.push(crossings);
  for(const m of level.route?.machines??[])nodes.push(machinery(kit,m));
  group.add(...nodes, sails.group);
  const pad = buildPad(kit, level.plate);
  group.add(pad.group);

  return {
    group,
    nodes, updateCrossings: crossings.update,
    /** Call once the nodes are placed and shown or hidden. */
    drawSails: sails.update,
    setPlate: pad.setPressed,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
