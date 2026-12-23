import type { MapMood } from "../../lighting";

/**
 * 4 Surreal Backrooms Room Lighting Zones:
 * 1. Level 0 Yellow Hall — buzzing pale-yellow fluorescent hum
 * 2. White-Tiled Poolrooms — luminous dreamy cool-aqua skylight
 * 3. Dark Classroom — eerie dim twilight shadows
 * 4. Level ! Emergency Corridor — intense dramatic crimson emergency wash
 */
export const backroomsLighting: MapMood = {
  sky: 0xfff4be,
  ground: 0x9b8e56,
  fill: 1.28,
  key: 0.72,
  keyColor: 0xfff2c6,
  zones: [
    // Level 0 Main Yellow Wallpaper Hall & Maze
    {
      bounds: [-16, 11.5, -16, 6, 0, 3.8],
      sky: 0xfff3ba,
      ground: 0x9b8d52,
      fill: 1.32,
    },
    // White-Tiled Poolrooms
    {
      bounds: [-16, 3.5, 6, 18, 0, 3.8],
      sky: 0xdcfbff,
      ground: 0x48b8c4,
      fill: 1.48,
    },
    // Dark Classroom (intentionally dim!)
    {
      bounds: [3.5, 11.5, 6, 18, 0, 3.8],
      sky: 0x768692,
      ground: 0x262925,
      fill: 0.58,
    },
    // Level ! Red-Blue Emergency Corridor
    {
      bounds: [11.5, 16, -16, 18, 0, 3.8],
      sky: 0xff5a5a,
      ground: 0x5c1418,
      fill: 1.02,
    },
  ],
  lamps: [
    // Level 0 buzzing yellow-white fluorescent banks
    { pos: [-12, 3.3, -11], color: 0xfff4c2, intensity: 16, distance: 13, decay: 1.55 },
    { pos: [-2, 3.3, -11], color: 0xfff4c2, intensity: 18, distance: 14, decay: 1.5 },
    { pos: [6, 3.3, -10], color: 0xfff4c2, intensity: 16, distance: 13, decay: 1.55 },
    { pos: [-12, 3.3, 0], color: 0xfff4c2, intensity: 15, distance: 13, decay: 1.55 },
    { pos: [0, 3.3, -1], color: 0xfff4c2, intensity: 18, distance: 14, decay: 1.5 },
    { pos: [7, 3.3, 2], color: 0xfff4c2, intensity: 15, distance: 12, decay: 1.55 },
    // Poolrooms luminous aqua skylights
    { pos: [-11, 3.3, 12], color: 0xcefaff, intensity: 22, distance: 15, decay: 1.45 },
    { pos: [-2, 3.3, 12], color: 0xcefaff, intensity: 22, distance: 15, decay: 1.45 },
    // Dark Classroom single eerie dim cold tube
    { pos: [7.5, 3.3, 12], color: 0x9cb2c2, intensity: 6.5, distance: 10, decay: 1.85 },
    // Level ! Crimson Red Emergency Beacons + Blue EXIT accent
    { pos: [13.75, 3.2, -12], color: 0xff2828, intensity: 22, distance: 13, decay: 1.5 },
    { pos: [13.75, 3.2, -3], color: 0xff2828, intensity: 22, distance: 13, decay: 1.5 },
    { pos: [13.75, 3.2, 6], color: 0xff2828, intensity: 22, distance: 13, decay: 1.5 },
    { pos: [13.75, 3.2, 15], color: 0x3b86ff, intensity: 16, distance: 11, decay: 1.6 },
  ],
};
