export const tiers = {
  low: {
    name: "Thấp",
    dpr: 1,
    min: 0.62,
    ms: 33.3,
    shadow: 1024,
    grass: 21,
    density: 0.48,
    tree: 18,
    post: false,
    mist: false,
  },
  medium: {
    name: "Vừa",
    dpr: 1.25,
    min: 0.72,
    ms: 16.7,
    shadow: 2048,
    grass: 30,
    density: 0.76,
    tree: 28,
    post: false,
    mist: true,
  },
  high: {
    name: "Cao",
    dpr: 1.5,
    min: 0.8,
    ms: 16.7,
    shadow: 2048,
    grass: 39,
    density: 1,
    tree: 35,
    post: true,
    mist: true,
  },
} as const;
export type Tier = keyof typeof tiers;
export type Mode = Tier | "auto";
export const modes: Mode[] = ["auto", "low", "medium", "high"];
const key = "mist-herd.quality";
export function preference(): Mode {
  try {
    const saved = localStorage.getItem(key) as Mode;
    if (modes.includes(saved)) return saved;
  } catch {}
  return "auto";
}
export function saveMode(mode: Mode) {
  try {
    localStorage.setItem(key, mode);
  } catch {
    /* Storage may be disabled. */
  }
}
