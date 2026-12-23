import * as T from "three";
import type { Scenery } from "../scenery";
import { levelZeroDecor } from "./backrooms/level-zero-decor";
import { backroomsSubzoneDecor } from "./backrooms/subzone-decor";

/**
 * Orchestrates all non-collidable Backrooms Level 0 fluorescent grid, fake windows,
 * bentwood coat racks, traffic signs, Poolrooms turquoise water/slide/toys,
 * Dark Classroom chalkboard, and Level ! crimson emergency corridor beacons.
 */
export function backroomsDecor(room: T.Group, props: Scenery) {
  levelZeroDecor(room, props);
  backroomsSubzoneDecor(room, props);
}
