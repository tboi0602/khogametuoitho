export type Levels = { music: number; effects: number; others: boolean };
const key = "mist-herd.audio";
export const defaults: Levels = { music: 65, effects: 85, others: true };
export function readLevels(): Levels {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "{}");
    const level = (n: number, f: number) =>
      Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : f;
    return {
      music: level(data.music, defaults.music),
      effects: level(data.effects, defaults.effects),
      others: data.others !== false,
    };
  } catch {
    return defaults;
  }
}
export function saveLevels(v: Levels) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private storage */
  }
}
