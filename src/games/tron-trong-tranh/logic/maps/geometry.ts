export type Point = { x: number; y: number; z: number };
export type Box = Point & { w: number; h: number; d: number; color: number };
export type Finish =
  | "grain"
  | "wood"
  | "tile"
  | "paper"
  | "crate"
  | "damask"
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
export type Solid = Box & { finish?: Finish; shape?: Shape };
