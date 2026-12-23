import * as T from "three";
import type { Scenery } from "../scenery";
import { farmFixtures } from "./farm/fixtures";
import { farmCutouts } from "./farm/cutouts";

/**
 * Orchestrates all non-collidable studio fixtures, painted backdrop murals,
 * hanging cotton clouds, hot-air balloon, 2D wooden cow/sheep cutouts, and
 * barn/silo/IBC details for the Indoor Country ("Nông trại trong nhà") map.
 */
export function farmDecor(room: T.Group, props: Scenery) {
  farmFixtures(room, props);
  farmCutouts(room, props);
}
