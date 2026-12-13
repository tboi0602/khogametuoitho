import { inside, type Point } from "../../../logic/forest";
import type { MapId } from "../../../logic/maps";
import { deckHeight, wading } from "../../../logic/water";
import { pathDistance } from "../../../logic/landforms";
export const surfaces = [
  "grass",
  "soil",
  "snow",
  "floor",
  "bridge",
  "water",
] as const;
export type Surface = (typeof surfaces)[number];
export function surface(p: Point, map: MapId): Surface {
  if (inside(p)) return "floor";
  return deckHeight(p, map) > 0
    ? "bridge"
    : wading(p, map)
      ? "water"
      : map === "snow"
        ? "snow"
        : map === "canyon" || map === "cove" || pathDistance(p.x, p.z, map) < 0
          ? "soil"
          : "grass";
}
