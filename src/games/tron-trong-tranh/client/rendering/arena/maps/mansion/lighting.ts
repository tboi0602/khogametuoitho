import type { MapMood } from "../../lighting";

/**
 * 8 distinct Room Lighting Zones matching the original Hide-and-Seek Mansion:
 * - Warm golden banquet hall with 3 glowing crystal chandeliers
 * - Warm sconce-lit green damask corridor
 * - Crisp cool fluorescent red damask laundry room (upper floor)
 * - Cozy warm/neutral blue parlor + loft
 * - Bright cool-white emerald tiled restroom
 * - Dim sterile cool-blue industrial kitchen
 * - Warm moody oak library with green banker's lamps
 * - Dark dramatic industrial brick warehouse
 */
export const mansionLighting: MapMood = {
  sky: 0xffe9c8,
  ground: 0x4b3424,
  fill: 1.05,
  key: 0.72,
  keyColor: 0xffe4be,
  zones: [
    // 1. Grand Banquet Hall + Mezzanine Balcony
    {
      bounds: [-8, 8, -16, -1, 0, 8],
      sky: 0xffe5b4,
      ground: 0x5c3c24,
      fill: 1.18,
    },
    // 2. Green Damask Corridor
    {
      bounds: [-16, 16, -1, 4, 0, 3.6],
      sky: 0xebffd4,
      ground: 0x3b4828,
      fill: 1.02,
    },
    // 3. Red Damask Laundry Room (Upper Floor)
    {
      bounds: [-16, -2, -1, 4, 3.4, 7.2],
      sky: 0xf0f6ff,
      ground: 0x5c2224,
      fill: 1.1,
    },
    // 4. Blue Damask Parlor + Loft
    {
      bounds: [8, 16, -16, -1, 0, 7],
      sky: 0xe3f1fa,
      ground: 0x4b3b2d,
      fill: 1.05,
    },
    // 5. Emerald Restroom
    {
      bounds: [-16, -8, 4, 14, 0, 4.2],
      sky: 0xeafff8,
      ground: 0x3f6b5e,
      fill: 1.25,
    },
    // 6. Industrial Commercial Kitchen (intentionally dim & cool!)
    {
      bounds: [-16, -8, -16, -1, 0, 4.0],
      sky: 0xc5dde8,
      ground: 0x263f4c,
      fill: 0.72,
    },
    // 7. Grand Oak Library
    {
      bounds: [-8, 4, 4, 14, 0, 4.6],
      sky: 0xffd594,
      ground: 0x4a2c18,
      fill: 0.92,
    },
    // 8. Brick Storage Warehouse (dark, dramatic shadow pockets!)
    {
      bounds: [4, 16, 4, 14, 0, 5],
      sky: 0xd9bfa3,
      ground: 0x382822,
      fill: 0.62,
    },
  ],
  lamps: [
    // Banquet Hall — 3 grand crystal chandeliers + piano/balcony warm fill
    { pos: [-3.5, 5.9, -11.5], color: 0xffd88c, intensity: 22, distance: 16, decay: 1.5 },
    { pos: [1.5, 5.9, -11.5], color: 0xffd88c, intensity: 22, distance: 16, decay: 1.5 },
    { pos: [4.8, 5.9, -7.8], color: 0xffd88c, intensity: 18, distance: 14, decay: 1.5 },
    { pos: [0, 3.0, -3.2], color: 0xffe2a8, intensity: 14, distance: 12, decay: 1.6 },
    { pos: [-5.5, 5.2, -14.5], color: 0xffd284, intensity: 12, distance: 10, decay: 1.6 },
    // Green Damask Corridor — warm wall sconces along the loop
    { pos: [-11.5, 2.7, 1.5], color: 0xffdd98, intensity: 11, distance: 10, decay: 1.7 },
    { pos: [-4, 2.7, 1.5], color: 0xffdd98, intensity: 11, distance: 10, decay: 1.7 },
    { pos: [4, 2.7, 1.5], color: 0xffdd98, intensity: 11, distance: 10, decay: 1.7 },
    { pos: [11.5, 2.7, 1.5], color: 0xffdd98, intensity: 11, distance: 10, decay: 1.7 },
    // Red Damask Laundry (Upper Floor) — crisp twin fluorescent tubes
    { pos: [-11.5, 6.45, 1.6], color: 0xf4f8ff, intensity: 18, distance: 12, decay: 1.5 },
    { pos: [-5.5, 6.45, 1.6], color: 0xf4f8ff, intensity: 18, distance: 12, decay: 1.5 },
    // Blue Damask Parlor — central ceiling dome + warm orange corner lamp
    { pos: [12, 4.9, -8.5], color: 0xf7f2e6, intensity: 16, distance: 13, decay: 1.5 },
    { pos: [14.2, 2.2, -13.5], color: 0xffa652, intensity: 9, distance: 8, decay: 1.8 },
    // Emerald Restroom — bright clean overhead wash
    { pos: [-12, 3.3, 9], color: 0xf0fffc, intensity: 16, distance: 12, decay: 1.5 },
    // Industrial Kitchen — cool dim sterile fluorescents
    { pos: [-12, 3.3, -11.5], color: 0xcbe4f0, intensity: 10, distance: 11, decay: 1.7 },
    { pos: [-12, 3.3, -4.5], color: 0xcbe4f0, intensity: 8.5, distance: 10, decay: 1.7 },
    // Grand Oak Library — warm ambient + green banker's lamp accents
    { pos: [-2, 3.6, 9], color: 0xffcf82, intensity: 15, distance: 12, decay: 1.6 },
    { pos: [-5.2, 1.6, 8.5], color: 0x72e078, intensity: 5, distance: 5.5, decay: 2.0 },
    { pos: [1.4, 1.6, 8.5], color: 0x72e078, intensity: 5, distance: 5.5, decay: 2.0 },
    // Brick Storage Warehouse — moody industrial overhead bulbs leaving deep dark alcoves
    { pos: [9.5, 3.8, 9], color: 0xffe0b5, intensity: 11, distance: 11, decay: 1.8 },
    { pos: [13.5, 3.5, 11.5], color: 0xffcf94, intensity: 7, distance: 8, decay: 1.9 },
  ],
};
