import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Level } from "../../../logic/levels/cloud-isle";
import { INTERACTIVE, SCENERY } from "../arena/palette";
import { KIT_PIECES, type Kit, type KitPiece } from "./kit";
import { kitSizes } from "./kit-sizes";

/**
 * Plain stand-ins for every kit piece, drawn in code, used while `kit.glb` cannot be loaded.
 * Same names, sizes and origins as the baked kit, so the layers place them identically; only
 * the detail and the baked AO are missing.
 */

type Part = { geometry: T.BufferGeometry; color: string };

function painted({ geometry, color }: Part) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute("uv");
  const c = new T.Color(color);
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  return g;
}

function join(...parts: Part[]) {
  const pieces = parts.map(painted);
  const merged = mergeGeometries(pieces)!;
  pieces.forEach((g) => g.dispose());
  return merged;
}

/** Box with its bottom (or, `centred`, its centre) at the origin. */
const box = (w: number, h: number, d: number, color: string, y = h / 2): Part => ({ geometry: new T.BoxGeometry(w, h, d).translate(0, y, 0), color });
const cone = (r: number, h: number, color: string, y = h / 2, segments = 7): Part => ({ geometry: new T.ConeGeometry(r, h, segments).translate(0, y, 0), color });
const blob = (r: number, color: string, y: number, squash = 1): Part => ({ geometry: new T.IcosahedronGeometry(r, 1).scale(1, squash, 1).translate(0, y, 0), color });
/** Upside-down cone: flat top at y=0, hanging down to y=-h. */
const hanging = (r: number, h: number, color: string): Part => ({ geometry: new T.ConeGeometry(r, h, 8).rotateX(Math.PI).translate(0, -h / 2, 0), color });

export function fallbackKit(level: Level): Kit {
  const s = kitSizes(level);
  const make: Record<KitPiece, () => T.BufferGeometry> = {
    gate_pier: () => join(box(...s.gatePier, SCENERY.stone)),
    gate_lintel: () => join(box(...s.gateLintel, SCENERY.stoneTrim)),
    post: () => join(box(...s.post, SCENERY.wood)),
    beam: () => join(box(...s.beam, SCENERY.wood)),
    crate: () => join(box(...s.crate, INTERACTIVE.crate, 0)),
    weight: () => join(box(...s.weight, INTERACTIVE.weight, 0)),
    door: () => join(box(...s.door, INTERACTIVE.door, 0)),
    cliff_0: () => join(hanging(0.5, 1, SCENERY.cliff)),
    cliff_1: () => join(hanging(0.5, 0.9, SCENERY.cliff)),
    cliff_2: () => join(hanging(0.5, 1, SCENERY.cliffDeep)),
    cliff_3: () => join(hanging(0.5, 0.95, SCENERY.cliff)),
    boulder_0: () => join(blob(0.45, SCENERY.stone, 0.3, 0.75)),
    boulder_1: () => join(blob(0.42, SCENERY.stoneDark, 0.28, 0.7)),
    pebble: () => join(blob(0.13, SCENERY.stoneTrim, 0.05, 0.6)),
    standing_stone: () => join(box(0.7, 2, 0.45, SCENERY.stone)),
    tree_0: () => join(cone(0.15, 1.9, SCENERY.bark), blob(0.95, SCENERY.leaves[0], 2.35, 0.86)),
    tree_1: () => join(cone(0.12, 1.4, SCENERY.bark), blob(0.62, SCENERY.leaves[1], 2.4, 2)),
    pine_0: () => join(cone(0.12, 1.0, SCENERY.bark), cone(0.95, 2.6, SCENERY.pine, 1.9)),
    bush_0: () => join(blob(0.6, SCENERY.leaves[2], 0.3, 0.8)),
    tuft: () => join(cone(0.07, 0.25, SCENERY.lawnEdge, 0.125, 4)),
    fence: () => join(box(2.1, 0.1, 0.06, SCENERY.wood, 0.78), box(2.1, 0.1, 0.06, SCENERY.wood, 0.42), box(0.12, 1, 0.12, SCENERY.woodDark)),
    barrel: () => join({ geometry: new T.CylinderGeometry(0.3, 0.3, 0.8, 12).translate(0, 0.4, 0), color: SCENERY.wood }),
    sack: () => join(blob(0.28, SCENERY.sack, 0.27)),
    sign: () => join(box(s.signBoard[0], s.signBoard[1], 0.12, SCENERY.wood, s.signBoard[2]), box(0.14, s.signBoard[2], 0.14, SCENERY.woodDark)),
    watchtower: () => join(box(2, 5.1, 2, SCENERY.stone)),
    ruin_wall: () => join(box(3, 1.3, 0.6, SCENERY.stone)),
    far_tower: () => join(box(7, 26, 7, SCENERY.stone)),
    far_round_tower: () => join({ geometry: new T.CylinderGeometry(3.6, 3.6, 21, 10).translate(0, 10.5, 0), color: SCENERY.stone }, cone(4, 6.5, SCENERY.woodDark, 24.25, 10)),
    far_keep: () => join(box(18, 17, 14, SCENERY.stone)),
    far_wall: () => join(box(40, 10, 3.4, SCENERY.stone)),
    far_house: () => join(box(6, 4.4, 5, SCENERY.stoneTrim), cone(4.2, 2.6, SCENERY.wood, 5.7, 4)),
    far_cliff_0: () => join(hanging(28, 30, SCENERY.cliff), box(46, 0.6, 38, SCENERY.lawnEdge, 0.3)),
    far_cliff_1: () => join(hanging(26, 34, SCENERY.cliff), box(46, 0.6, 38, SCENERY.lawnEdge, 0.3)),
  };
  const pieces = new Map(KIT_PIECES.map((name) => [name, make[name]()]));
  return { get: (name) => pieces.get(name)! };
}
