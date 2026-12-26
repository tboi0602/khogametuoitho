export const arenas = [
  { id: "sky-ruins", name: "Phế Tích Trên Mây", hint: "Binh khí cổ" },
  { id: "floating-construction", name: "Công Trường Lơ Lửng", hint: "Dụng cụ công trường" },
  { id: "sky-archipelago", name: "Quần Đảo Cầu Treo", hint: "Đồ đi biển và đồ vui" },
  { id: "coal-express", name: "Chuyến Tàu Than", hint: "Nạp than · Đua điểm 3 phút" },
] as const;
export type ArenaId = (typeof arenas)[number]["id"];
export const healthOptions = [100, 200, 500, 1000] as const;
export const winOptions = Array.from({ length: 10 }, (_, i) => i + 1);
export type SoloConfig = { mode: "solo"; map: ArenaId; maxHp: (typeof healthOptions)[number]; target: number };

/** Room settings saved before SOLO may still contain a course and its checkpoints. */
export function soloConfig(raw: unknown): SoloConfig {
  const { map, maxHp, target } = (raw ?? {}) as Partial<SoloConfig>;
  return {
    mode: "solo",
    map: arenas.find((a) => a.id === map)?.id ?? arenas[0].id,
    target: winOptions.find((n) => n === target) ?? 3,
    maxHp: healthOptions.find((hp) => hp === maxHp) ?? 100,
  };
}
