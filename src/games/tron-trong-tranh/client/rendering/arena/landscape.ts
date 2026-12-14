import * as T from "three";
import { world } from "../../../logic/maps/world";
import type { MapId } from "../../../logic/maps/catalog";
import { scenery } from "./scenery";
import { exhibition } from "./exhibition";
import { valley, port, lanternStreet } from "./outdoors";

export function landscape(id: Exclude<MapId, "school">) {
  const room = new T.Group(),
    props = scenery(room);
  for (const b of world(id).blocks)
    props.box(b.x, b.y, b.z, b.w, b.h, b.d, b.color, b.finish);
  if (id === "gallery") exhibition(room, props);
  else {
    const sky = new T.SphereGeometry(45, 32, 32);
    const y = sky.attributes.position;
    const rgb = [];
    for (let i = 0; i < y.count; i++) {
      const t = Math.min(1, Math.max(0, y.getY(i) / 24));
      const color = new T.Color(id === "village" ? 0xffd59b : 0xd9fbff).lerp(
        new T.Color(id === "village" ? 0xe76e76 : 0x248dec),
        Math.sqrt(t),
      );
      rgb.push(color.r, color.g, color.b);
    }
    sky.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    const dome = new T.Mesh(
      sky,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }),
    );
    dome.raycast = () => {};
    room.add(dome);
    if (id === "voxel") valley(props);
    else if (id === "harbor") port(props);
    else lanternStreet(props);
  }
  props.flush();
  return room;
}
