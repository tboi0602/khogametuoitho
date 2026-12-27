import { gardenSettings, type GardenSettings } from "./solo/orchard/settings";

export const arenas = [
  { id: "sky-ruins", name: "Phế Tích Trên Mây", hint: "Binh khí cổ" },
  { id: "floating-construction", name: "Công Trường Lơ Lửng", hint: "Dụng cụ công trường" },
  { id: "sky-archipelago", name: "Quần Đảo Cầu Treo", hint: "Đồ đi biển và đồ vui" },
  { id: "coal-express", name: "Chuyến Tàu Than", hint: "Nạp than · Đua điểm 3 phút" },
  { id: "mango-orchard", name: "Vườn Xoài Miền Tây", hint: "Trộm xoài · Coi chừng chó!" },
  { id: "museum-heist", name: "Bảo Tàng Hoàng Gia", hint: "Giả NPC · Trộm tranh & vẽ tranh giả" },
] as const;
export type ArenaId = (typeof arenas)[number]["id"];
export function isSurvival(id: ArenaId) {
  return id !== "coal-express" && id !== "mango-orchard" && id !== "museum-heist";
}
export const healthOptions = [100, 200, 500, 1000] as const;
export const winOptions = Array.from({ length: 10 }, (_, i) => i + 1);
export const policeOptions = [1, 2, 3] as const;
export const paintingOptions = [3, 4, 5, 6] as const;
export const durationOptions = [120, 210, 300, 480] as const;
export const similarityOptions = [20, 30, 50, 70] as const;
export const npcOptions = [10, 15, 20, 25] as const;
export const POLICE_RANGE = [1, 9] as const;
export const PAINTING_RANGE = [1, 12] as const;
export const DURATION_RANGE = [30, 1800] as const;
export const SIMILARITY_RANGE = [10, 95] as const;
export const NPC_RANGE = [4, 30] as const;
export const museumSizeOptions = ["small", "medium", "large"] as const;
export type MuseumSize = (typeof museumSizeOptions)[number];
const defaultNpcsBySize: Record<MuseumSize, number> = { small: 10, medium: 15, large: 20 };
export type SoloConfig = {
  mode: "solo";
  map: ArenaId;
  maxHp: number;
  target: number;
  policeCount?: number;
  paintings?: number;
  heistDuration?: number;
  minSimilarity?: number;
  npcCount?: number;
  museumSize?: MuseumSize;
  orchard?: GardenSettings;
};

function validInt(raw: unknown, [min, max]: readonly [number, number], fallback: number) {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= min && raw <= max ? raw : fallback;
}

/** Room settings saved before SOLO may still contain a course and its checkpoints. */
export function soloConfig(raw: unknown): SoloConfig {
  const { map, maxHp, target, policeCount, paintings, heistDuration, minSimilarity, npcCount, museumSize, orchard } = (raw ??
    {}) as Partial<SoloConfig>;
  const resolvedSize = museumSizeOptions.find((s) => s === museumSize) ?? "medium";
  return {
    mode: "solo",
    map: arenas.find((a) => a.id === map)?.id ?? arenas[0].id,
    target: winOptions.find((n) => n === target) ?? 3,
    maxHp: healthOptions.find((hp) => hp === maxHp) ?? 100,
    policeCount: validInt(policeCount, POLICE_RANGE, 1),
    ...(orchard ? { orchard: gardenSettings(orchard) } : {}),
    paintings: validInt(paintings, PAINTING_RANGE, 4),
    heistDuration: validInt(heistDuration, DURATION_RANGE, 210),
    minSimilarity: validInt(minSimilarity, SIMILARITY_RANGE, 30),
    npcCount: validInt(npcCount, NPC_RANGE, defaultNpcsBySize[resolvedSize]),
    museumSize: resolvedSize,
  };
}
