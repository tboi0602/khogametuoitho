import * as T from "three";
import type { Scenery } from "../scenery";
import { grandPiano } from "../props/piano";
import { mansionFixtures } from "./mansion/fixtures";
import { mansionDecorDetails } from "./mansion/decor";

/**
 * Orchestrates all non-collidable architectural lighting fixtures, rugs,
 * curtains, party bunting, clotheslines and hero visual meshes for the
 * 8-room Mansion.
 */
export function mansionDecor(room: T.Group, props: Scenery) {
  grandPiano(props, -6.85, -7.6, -6.88);
  mansionFixtures(room, props);
  mansionDecorDetails(room, props);
}
