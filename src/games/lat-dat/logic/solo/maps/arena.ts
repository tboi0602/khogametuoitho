import type { Ascent } from "./ascent";
import type { Stand } from "./armory";
import type { MapProp } from "./props";
import type { ArenaId } from "../../mode";
import type { Vec } from "../../math";

export type Surface =
  | "plaza"
  | "stone"
  | "pillar"
  | "step"
  | "grass"
  | "rock"
  | "steel"
  | "girder"
  | "cart"
  | "sandstone"
  | "crystal"
  | "cargo"
  | "timber"
  | "roof"
  | "bridge"
  | "pad"
  | "ledge"
  | "crag";
export type Piece = { kind: Surface; at: Vec; size: Vec; yaw: number; pitch?: number; launchSpeed?: number; launchY?: number };
export type Layout = {
  id: ArenaId;
  revision: number;
  killY: number;
  journey?: import("../train-settings").TrainSettings;
  garden?: import("./orchard").Garden;
  museum?: import("./museum").MuseumSpec;
  bombMine?: import("./bomb-tag").BombMineSpec;
  starts: Vec[];
  ascents: Ascent[];
  overlooks: Vec[];
  bushes: Vec[];
  pieces: Piece[];
};

export function piece(kind: Surface, at: Vec, size: Vec, yaw = 0): Piece {
  return { kind, at, size, yaw };
}

export type Arena = Layout & { drops: Stand[]; props: MapProp[] };
