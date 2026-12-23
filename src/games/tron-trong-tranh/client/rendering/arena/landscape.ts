import { surfaceClearance } from "./surface-clearance";
import { workshop } from "./props/workshop";
import { loadProps } from "./props/model-loader";
import * as T from "three";
import { world } from "../../../logic/maps/world";
import type { MapId } from "../../../logic/maps/catalog";
import { scenery, type Scenery } from "./scenery";
import { mansionDecor } from "./maps/mansion";
import { farmDecor } from "./maps/farm";
import { backroomsDecor } from "./maps/backrooms";
import { sewerDecor } from "./maps/sewer";
import { hotelDecor } from "./maps/hotel";

const decor: Record<MapId, (room: T.Group, props: Scenery) => void> = {
  mansion: mansionDecor,
  farm: farmDecor,
  backrooms: backroomsDecor,
  sewer: sewerDecor,
  hotel: hotelDecor,
};

/** Populate an existing Group with collision boxes, static decor and instanced GLB props. */
export function populateLandscape(room: T.Group, id: MapId) {
  const props = scenery(room, true);
  for (const b of surfaceClearance(world(id).visuals))
    if (!b.model)
      props.box(b.x, b.y, b.z, b.w, b.h, b.d, b.color, b.finish, b.shape);
  const models = world(id).visuals.filter(
    (b) => b.model && !workshop(props, b),
  );
  decor[id](room, props);
  props.flush();
  loadProps(room, models);
  return room;
}

/** Collision boxes of the map plus its visual-only dressing. */
export function landscape(id: MapId) {
  return populateLandscape(new T.Group(), id);
}
