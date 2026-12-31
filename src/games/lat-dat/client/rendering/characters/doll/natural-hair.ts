import type { AnimeStyle } from "../../../../logic/look";

// Smooth, cohesive Meta/Facebook-Avatar-inspired clay hair parameters.
// Every silhouette is formed primarily by the continuous sculpted crown surface
// (zero spiky cactus cones or cheek-clipping face slivers).
export type Cut = {
  fringe: number;
  temple: number;
  nape: number;
  part: number;
  lift: number;
  sweep: number;
  ripple: number;
  fullness: number;
  bob?: boolean;
  curls?: number;
  /** Smooth rounded pompadour / slick-back crest elevation on front crown. */
  quiff?: number;
  /** Soft broad horizontal wave amplitude for wavy / shoulder-length styles. */
  waves?: number;
  /** Gentle outward flip at the bottom hem (wolf-cut / wavy ends). */
  flare?: number;
  /** Crisp smooth straight-across full fringe (blunt bob). */
  blunt?: boolean;
  /** Symmetrical soft curtain-bang arch over the forehead. */
  curtain?: number;
  /** Pillowy continuous cloud-afro puffiness. */
  cloud?: number;
  /** Rounded curls following the hairline and the crown as a single surface. */
  ringlets?: number;
};

export const cuts: Record<AnimeStyle, Cut> = {
  // 9: Luffy — sleek shaggy pirate fringe tucked neatly under straw hat (no bulbous mushroom sides)
  luffy: { fringe: 0.34, temple: -0.20, nape: -0.48, part: -0.22, lift: 0.11, sweep: 0.36, ripple: 0.064, fullness: 0.072 },
  // 10: Zoro — clean, tight, handsome sculpted short crop with subtle crown texture (zero warts/spikes)
  zoro: { fringe: 0.46, temple: 0.04, nape: -0.24, part: 0.26, lift: 0.13, sweep: -0.45, ripple: 0.058, fullness: 0.092, quiff: 0.13 },
  // 11: Sanji — silky blonde swept side-part wave
  sanji: { fringe: 0.34, temple: -0.28, nape: -0.52, part: -0.46, lift: 0.28, sweep: 0.88, ripple: 0.042, fullness: 0.115 },
  // 12: Naruto — bright fluffy layered anime hair with broad smooth waves (zero durian bumps)
  naruto: { fringe: 0.38, temple: -0.18, nape: -0.44, part: 0.22, lift: 0.15, sweep: -0.32, ripple: 0.082, fullness: 0.13, quiff: 0.14 },
  // 13: Sasuke — sleek dark parted hair with flared collar-length back
  sasuke: { fringe: 0.36, temple: -0.42, nape: -0.66, part: 0, lift: 0.26, sweep: 0.1, ripple: 0.045, fullness: 0.1, curtain: 0.14, flare: 0.14 },
  // 14: Sakura — silky curved chin-length bob framing the jaw cleanly
  sakura: { fringe: 0.4, temple: -0.78, nape: -0.84, part: 0.14, lift: 0.24, sweep: -0.22, ripple: 0.036, fullness: 0.11, bob: true },
};
