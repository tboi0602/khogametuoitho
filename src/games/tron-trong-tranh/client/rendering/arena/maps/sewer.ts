import * as T from "three";
import type { Scenery } from "../scenery";
import { sewerArchitecture } from "./sewer/architecture";
import { sewerGraffiti } from "./sewer/graffiti";

/**
 * Orchestrates all non-collidable Sewer brick vaults, wet muddy-brown canal water,
 * curved arching sewer pipes, steel-grate neon-purple lounge lamps and street graffiti.
 */
export function sewerDecor(room: T.Group, props: Scenery) {
  sewerArchitecture(room, props);
  sewerGraffiti(room, props);
}
