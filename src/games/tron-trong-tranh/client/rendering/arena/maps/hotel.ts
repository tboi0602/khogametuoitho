import * as T from "three";
import type { Scenery } from "../scenery";
import { hotelFixtures } from "./hotel/fixtures";
import { hotelPenguins } from "./hotel/penguins";

/**
 * Orchestrates all non-collidable Penguin Hotel lighting fixtures, velvet rope
 * stanchions, party bunting, balloon pillars, Giant Fuzzy Penguin centerpiece,
 * colorful sofa/bed plushies and suite penguin rugs.
 */
export function hotelDecor(room: T.Group, props: Scenery) {
  hotelFixtures(room, props);
  hotelPenguins(room, props);
}
