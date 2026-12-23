export type Point = { x: number; y: number; z: number };
export type Box = Point & { w: number; h: number; d: number; color: number };
export type Finish =
  | "grain"
  | "wood"
  | "tile"
  | "paper"
  | "crate"
  | "damask"
  | "damask_green"
  | "damask_red"
  | "damask_blue"
  | "mahogany"
  | "parquet"
  | "marble_dot"
  | "tile_emerald"
  | "tile_kitchen"
  | "hex_blue"
  | "brick_aged"
  | "concrete_raw"
  | "ceiling_coffer"
  | "grass_turf"
  | "barn_red"
  | "hay_bale"
  | "checker_navy"
  | "hotel_blue"
  | "pool_tile"
  | "backrooms_wall"
  | "backrooms_carpet"
  | "sewer_brick"
  | "fabric"
  | "brass"
  | "checker"
  | "marble"
  | "carpet"
  | "brick"
  | "concrete"
  | "grass"
  | "hay"
  | "wallpaper"
  | "plaster"
  | "metal"
  | "ice"
  // Self-coloured prints: paint them white to show the printed colours.
  | "rug"
  | "art"
  | "stripes"
  | "mosaic"
  | "boundary";
/**
 * How a solid is drawn. Collision always uses the box; a barrel or pipe is
 * just rendered round inside it.
 */
export type Shape = "barrel" | "pipe" | "column" | "sack";
/** Collision and visual box. Colours are sRGB hex values. */
export type Solid = Box & {
  finish?: Finish;
  step?: boolean;
  legHeight?: number;
  model?: string;
  shape?: Shape;
  yaw?: number;
  variant?: string;
  emissive?: number;
};
