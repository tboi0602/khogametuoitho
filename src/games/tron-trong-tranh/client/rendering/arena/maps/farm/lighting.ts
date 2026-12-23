import type { MapMood } from "../../lighting";

/**
 * Indoor Country ("Nông trại trong nhà") lighting mood:
 * Bright, clean enclosed warehouse studio illuminated by a grid of overhead
 * rectangular LED panels, warm wooden glow inside the Red Barn & Hayloft,
 * and rich green turf bounce light from the studio lawn.
 */
export const farmLighting: MapMood = {
  sky: 0xeafdf8,
  ground: 0x5c853c,
  fill: 1.55,
  key: 1.05,
  keyColor: 0xfff8ea,
  zones: [
    // Red Barn & Hayloft ("Gác cỏ") — warmer cozy barn lantern ambience
    {
      bounds: [3.5, 15, -17, -7.4, 0, 8.2],
      sky: 0xffe8c2,
      ground: 0x6b4b2a,
      fill: 1.25,
    },
    // Northwest Hay Stacks, IBC Totes & Silo — crisp studio cyan-white light
    {
      bounds: [-15, 3.5, -17, -5, 0, 8.2],
      sky: 0xe6fcf9,
      ground: 0x5b7c3e,
      fill: 1.5,
    },
    // West Cow & Sheep Cutout Pasture — bright studio turf bounce
    {
      bounds: [-15, -5, -5, 11, 0, 8.2],
      sky: 0xecfff6,
      ground: 0x659240,
      fill: 1.62,
    },
    // South Pumpkin Garden, Market Tent & Tractor Yard — warm studio daylight
    {
      bounds: [-5, 15, 2, 11, 0, 8.2],
      sky: 0xf7fdec,
      ground: 0x658742,
      fill: 1.55,
    },
  ],
  lamps: [
    // Overhead studio LED grid lamps
    { pos: [-9, 7.2, -10], color: 0xf6fffd, intensity: 24, distance: 18, decay: 1.45 },
    { pos: [0, 7.2, -9], color: 0xf6fffd, intensity: 22, distance: 18, decay: 1.45 },
    { pos: [-9, 7.2, 3], color: 0xfafff5, intensity: 24, distance: 18, decay: 1.45 },
    { pos: [0, 7.2, 2], color: 0xfafff5, intensity: 24, distance: 18, decay: 1.45 },
    { pos: [9, 7.2, 3], color: 0xfefcf0, intensity: 22, distance: 18, decay: 1.45 },
    // Red Barn & Hayloft warm golden interior bulbs
    { pos: [9.5, 4.4, -11.5], color: 0xffd792, intensity: 20, distance: 14, decay: 1.5 },
    { pos: [10.0, 4.6, -15.4], color: 0xffd284, intensity: 16, distance: 12, decay: 1.55 },
    // Glowing green studio EXIT doorway spill accents
    { pos: [14.1, 3.0, -2.5], color: 0x60f090, intensity: 5, distance: 6.5, decay: 1.9 },
  ],
};
