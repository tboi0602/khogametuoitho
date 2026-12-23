import type { MapMood } from "../../lighting";

/**
 * Penguin Hotel ("Khách sạn cánh cụt") lighting mood:
 * - Warm opulent golden chandeliers across the double-height Royal-Blue Lobby & Mezzanine
 * - Cozy amber lounge glow in the West Reception & Check-in Lounge
 * - Bright clean corridor sconces along the Checkered Hallway
 * - Warm restful bedside light in the 3 Blue-and-White Striped Guest Suites
 * - Crisp reflective spa light in the Burgundy-Tiled Luxury Bathroom
 */
export const hotelLighting: MapMood = {
  sky: 0xffeccf,
  ground: 0x3b4a68,
  fill: 1.22,
  key: 0.78,
  keyColor: 0xffe8c4,
  zones: [
    // Grand Penguin Lobby & Mezzanine Balcony
    {
      bounds: [-8.8, 8.8, -19, 2.5, 0, 8.0],
      sky: 0xffeac2,
      ground: 0x33476b,
      fill: 1.28,
    },
    // West Reception & Plush Lounge
    {
      bounds: [-16, -8.8, -19, 2.5, 0, 4.4],
      sky: 0xffdfa8,
      ground: 0x4d3422,
      fill: 1.15,
    },
    // East Luggage Room & Party Storage
    {
      bounds: [8.8, 16, -19, 2.5, 0, 4.4],
      sky: 0xf7ebd2,
      ground: 0x3a4761,
      fill: 1.12,
    },
    // Checkered Corridor
    {
      bounds: [-16, 16, 2.5, 5.6, 0, 4.4],
      sky: 0xfff0d6,
      ground: 0x314364,
      fill: 1.2,
    },
    // 3 Blue-and-White Striped Penguin Suites
    {
      bounds: [-16, 8, 5.6, 15, 0, 4.4],
      sky: 0xeaf4ff,
      ground: 0x493729,
      fill: 1.15,
    },
    // Burgundy-Tiled Luxury Bathroom
    {
      bounds: [8, 16, 5.6, 15, 0, 4.4],
      sky: 0xfff2f4,
      ground: 0x6b2230,
      fill: 1.32,
    },
  ],
  lamps: [
    // Grand Lobby chandeliers & giant penguin spotlight
    { pos: [0, 6.2, -11.4], color: 0xffe4aa, intensity: 28, distance: 18, decay: 1.45 },
    { pos: [0, 6.2, -2.5], color: 0xffe0a4, intensity: 22, distance: 16, decay: 1.5 },
    { pos: [-4.5, 5.8, -16.8], color: 0xffdca0, intensity: 14, distance: 12, decay: 1.55 },
    { pos: [4.5, 5.8, -16.8], color: 0xffdca0, intensity: 14, distance: 12, decay: 1.55 },
    // West Reception & East Luggage Room
    { pos: [-12.4, 3.6, -13.5], color: 0xffd590, intensity: 16, distance: 13, decay: 1.55 },
    { pos: [-12.4, 3.6, -3.5], color: 0xffd590, intensity: 15, distance: 12, decay: 1.6 },
    { pos: [12.4, 3.6, -10.5], color: 0xffe4b0, intensity: 16, distance: 13, decay: 1.55 },
    // Checkered Corridor sconces
    { pos: [-10, 3.4, 4.0], color: 0xffe4b2, intensity: 13, distance: 11, decay: 1.65 },
    { pos: [0, 3.4, 4.0], color: 0xffe4b2, intensity: 13, distance: 11, decay: 1.65 },
    { pos: [10, 3.4, 4.0], color: 0xffe4b2, intensity: 13, distance: 11, decay: 1.65 },
    // 3 Guest Suites + Burgundy Bath
    { pos: [-12, 3.5, 10.2], color: 0xf7f2e4, intensity: 15, distance: 11, decay: 1.6 },
    { pos: [-4, 3.5, 10.2], color: 0xf7f2e4, intensity: 15, distance: 11, decay: 1.6 },
    { pos: [4, 3.5, 10.2], color: 0xf7f2e4, intensity: 15, distance: 11, decay: 1.6 },
    { pos: [12.2, 3.5, 10.2], color: 0xfff6f8, intensity: 18, distance: 12, decay: 1.5 },
  ],
};
