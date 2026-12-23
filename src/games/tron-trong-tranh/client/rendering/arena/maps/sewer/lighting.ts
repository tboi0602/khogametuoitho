import type { MapMood } from "../../lighting";

/**
 * Underground Sewer ("Cống ngầm") lighting mood matching orig-sewer.jpg:
 * - Moody warm-amber caged industrial lamps casting deep brick shadows in the tunnels
 * - Wet reflective warm-ochre highlights over the muddy-brown canal
 * - Dramatic NEON-PURPLE / MAGENTA glow over the elevated Steel-Grate Lounge ("Cầu bảo trì")
 */
export const sewerLighting: MapMood = {
  sky: 0x9c8870,
  ground: 0x3b3124,
  fill: 0.82,
  key: 0.62,
  keyColor: 0xffd59e,
  zones: [
    // Elevated Neon-Purple Steel-Grate Lounge ("Cầu bảo trì")
    {
      bounds: [-18, 18, 13, 21, 3.2, 6.4],
      sky: 0xdc72ff,
      ground: 0x451a5c,
      fill: 1.05,
    },
    // South Vault Lower Chamber (subtle violet bounce from catwalk above)
    {
      bounds: [-18, 18, 13, 21, 0, 3.2],
      sky: 0xa674b8,
      ground: 0x382834,
      fill: 0.78,
    },
    // Muddy-Brown Vaulted Canal
    {
      bounds: [-18, 18, 2.6, 13, 0, 6.4],
      sky: 0xb0946e,
      ground: 0x4a3b26,
      fill: 0.88,
    },
    // North Pipe Tunnel & Central Brick Junction
    {
      bounds: [-18, 18, -15, 2.6, 0, 6.4],
      sky: 0x9a8264,
      ground: 0x382d22,
      fill: 0.76,
    },
  ],
  lamps: [
    // Iconic Neon-Purple / Magenta Floor Lamps on the Steel-Grate Lounge!
    { pos: [-3.8, 5.2, 17.6], color: 0xe038ff, intensity: 28, distance: 15, decay: 1.45 },
    { pos: [3.8, 5.2, 17.6], color: 0xe038ff, intensity: 28, distance: 15, decay: 1.45 },
    { pos: [-11.8, 5.2, 17.6], color: 0xd030ff, intensity: 22, distance: 13, decay: 1.5 },
    { pos: [11.8, 5.2, 17.6], color: 0xd030ff, intensity: 22, distance: 13, decay: 1.5 },
    // Warm amber caged industrial sewer bulbs along canal & tunnels
    { pos: [-11, 5.2, 7.8], color: 0xffc670, intensity: 18, distance: 14, decay: 1.55 },
    { pos: [0, 5.2, 7.8], color: 0xffc670, intensity: 18, distance: 14, decay: 1.55 },
    { pos: [12, 5.2, 7.8], color: 0xffc670, intensity: 18, distance: 14, decay: 1.55 },
    { pos: [0, 5.2, -1.6], color: 0xffbe68, intensity: 16, distance: 13, decay: 1.6 },
    { pos: [-12, 5.0, -1.6], color: 0xffb860, intensity: 14, distance: 12, decay: 1.65 },
    { pos: [12, 5.0, -1.6], color: 0xffb860, intensity: 14, distance: 12, decay: 1.65 },
    { pos: [-6, 5.2, -10.5], color: 0xffc472, intensity: 16, distance: 13, decay: 1.6 },
    { pos: [6, 5.2, -10.5], color: 0xffc472, intensity: 16, distance: 13, decay: 1.6 },
  ],
};
