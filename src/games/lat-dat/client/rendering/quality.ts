// Graphics presets, chosen in the pause menu and remembered per device.

export type Quality = "low" | "medium" | "high";
export const QUALITIES: readonly Quality[] = ["low", "medium", "high"];
export const QUALITY_LABEL: Record<Quality, string> = { low: "Thấp", medium: "Vừa", high: "Cao" };

export type QualityPreset = {
  pixelRatio: number;
  shadowSize: number;
  ao: boolean;
  bloom: boolean;
  /** 0–1 share of scattered decorations (pebbles, satellites). */
  decor: number;
};

export const PRESETS: Record<Quality, QualityPreset> = {
  low: { pixelRatio: 1, shadowSize: 1024, ao: false, bloom: false, decor: 0.4 },
  medium: { pixelRatio: 1.25, shadowSize: 2048, ao: false, bloom: true, decor: 0.75 },
  high: { pixelRatio: 2, shadowSize: 2048, ao: true, bloom: true, decor: 1 },
};

const KEY = "lat-dat:quality";
/** Older builds only had an "AO off" switch; honour it as the low preset. */
const LEGACY_AO = "lat-dat:ao";

export function loadQuality(): Quality {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored && (QUALITIES as string[]).includes(stored)) return stored as Quality;
    if (localStorage.getItem(LEGACY_AO) === "off") return "low";
  } catch { /* No storage: use the default. */ }
  return "medium";
}

export function saveQuality(quality: Quality) {
  try {
    localStorage.setItem(KEY, quality);
  } catch { /* Private mode: the choice just isn't remembered. */ }
}

/** One step down, used when frames stay slow. */
export const lowerQuality = (q: Quality): Quality => (q === "high" ? "medium" : "low");
