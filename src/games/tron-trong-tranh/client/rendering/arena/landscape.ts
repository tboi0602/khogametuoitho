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

/** Collision boxes of the map plus its visual-only dressing. */
export function landscape(id: MapId) {
  const room = new T.Group(),
    props = scenery(room);
  for (const b of world(id).blocks)
    props.box(b.x, b.y, b.z, b.w, b.h, b.d, b.color, b.finish, b.shape);
  decor[id](room, props);
  props.flush();
  return room;
}
