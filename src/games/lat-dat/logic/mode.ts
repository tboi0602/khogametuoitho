import { trainSettings, type TrainSettings } from "./solo/train-settings";
import { gardenSettings, type GardenSettings } from "./solo/orchard/settings";

export const arenas = [
  { id: "sky-ruins", name: "Phế Tích Trên Mây", hint: "Binh khí cổ" },
  { id: "floating-construction", name: "Công Trường Lơ Lửng", hint: "Dụng cụ công trường" },
  { id: "sky-archipelago", name: "Quần Đảo Cầu Treo", hint: "Đồ đi biển và đồ vui" },
  { id: "coal-express", name: "Chuyến Tàu Than", hint: "Nạp than · Đua điểm" },
  { id: "mango-orchard", name: "Vườn Xoài Miền Tây", hint: "Trộm xoài · Coi chừng chó!" },
  { id: "museum-heist", name: "Bảo Tàng Hoàng Gia", hint: "Giả NPC · Trộm tranh & vẽ tranh giả" },
  { id: "bomb-tag", name: "Mỏ Đá Lộ Thiên", hint: "Chạm truyền bom · Chạy trước khi nổ!" },
  { id: "old-school", name: "THCS Nguyễn Thái Bình", hint: "Trốn Tìm · Thăm trường cũ" },
] as const;
export type MapId = (typeof arenas)[number]["id"];
// The school uses its own walkable campus, outside the ragdoll arena builder.
export type ArenaId = Exclude<MapId, "old-school">;
export function isSurvival(id: MapId) {
  return id !== "old-school" && id !== "coal-express" && id !== "mango-orchard" && id !== "museum-heist" && id !== "bomb-tag";
}
export const HEALTH_RANGE = [1, 10000] as const;
export const ROUND_RANGE = [1, 100] as const;
export const BOMB_COUNT_RANGE = [1, 9] as const;
export const BOMB_DURATION_RANGE = [1, 300] as const;
export const BOMB_SPEED_RANGE = [0, 100] as const;
export const BOMB_STUN_RANGE = [0, 10] as const;
export const DEFAULT_BOMB_STUN = 1.5;
export const bombStunOptions = [0, 0.5, 1, DEFAULT_BOMB_STUN, 2, 3] as const;
export const DEFAULT_BOMB_BONUS = 30;
export const bombSpeedOptions = [0, 15, DEFAULT_BOMB_BONUS, 50, 75] as const;
export const healthOptions = [100, 200, 500, 1000] as const;
export const winOptions = Array.from({ length: 10 }, (_, i) => i + 1);
export const DEFAULT_POLICE_BONUS = 15;
export const POLICE_SPEED_RANGE = [0, 100] as const;
export const policeSpeedOptions = [0, 10, DEFAULT_POLICE_BONUS, 20, 25, 30] as const;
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
export const bombDurationOptions = [10, 15, 20, 0] as const; // 0 = random hidden timer
export const bombCountOptions = [1, 2, 3] as const;
export const bombSizeOptions = ["small", "medium", "large"] as const;
export type BombSize = (typeof bombSizeOptions)[number];
export type BombSettings = {
  /** Seconds per bomb, or 0 for random hidden duration (10–22s). */
  duration: number;
  /** Simultaneous active bombs (1–9, capped by alive players - 1). */
  count: number;
  /** Extra movement speed of the current holder, in percent. */
  speedBonus?: number;
  /** Stun duration in seconds, in tenths. Zero disables stun. */
  stunSeconds?: number;
  /** Initial mine arena width preset (shrinks every round/wave). */
  size: BombSize;
};
const defaultNpcsBySize: Record<MuseumSize, number> = { small: 10, medium: 15, large: 20 };
export const HIDE_RANGE = [10, 90] as const;
export const SEEK_RANGE = [60, 900] as const;
export const FRIENDS_RANGE = [1, 6] as const;
export const SEEK_SPEED_RANGE = [1, 100] as const;
export const DEFAULT_SEEK_BONUS = 15;
export type SchoolSettings = { hide: number; seek: number; friends: number; speedBonus:number };
export function schoolSettings(raw?: unknown): SchoolSettings {
  const { hide, seek, friends, speedBonus } = (raw ?? {}) as Partial<SchoolSettings>;
  return {
    hide: validInt(hide, HIDE_RANGE, 30),
    seek: validInt(seek, SEEK_RANGE, 300),
    friends: validInt(friends, FRIENDS_RANGE, 4),
    speedBonus: validInt(speedBonus, SEEK_SPEED_RANGE, DEFAULT_SEEK_BONUS),
  };
}

export type SoloConfig = {
  mode: "solo";
  map: MapId;
  school?: SchoolSettings;
  maxHp: number;
  target: number;
  policeCount?: number;
  policeSpeedBonus?: number;
  paintings?: number;
  heistDuration?: number;
  minSimilarity?: number;
  npcCount?: number;
  museumSize?: MuseumSize;
  train?: TrainSettings;
  orchard?: GardenSettings;
  bomb?: BombSettings;
};

function validInt(raw: unknown, [min, max]: readonly [number, number], fallback: number) {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= min && raw <= max ? raw : fallback;
}

export function bombSettings(raw?: unknown): Required<BombSettings> {
  const { duration, count, size, speedBonus, stunSeconds } = (raw ?? {}) as Partial<BombSettings>;
  return {
    duration: duration === 0 ? 0 : validInt(duration, BOMB_DURATION_RANGE, 15),
    count: validInt(count, BOMB_COUNT_RANGE, 1),
    stunSeconds:
      typeof stunSeconds === "number" && Number.isInteger(stunSeconds * 10) &&
      stunSeconds >= BOMB_STUN_RANGE[0] && stunSeconds <= BOMB_STUN_RANGE[1]
        ? stunSeconds : DEFAULT_BOMB_STUN,
    speedBonus: validInt(speedBonus, BOMB_SPEED_RANGE, DEFAULT_BOMB_BONUS),
    size: bombSizeOptions.find((s) => s === size) ?? "medium",
  };
}

/** Room settings saved before SOLO may still contain a course and its checkpoints. */
export function soloConfig(raw: unknown): SoloConfig {
  const {
    map,
    maxHp,
    target,
    policeCount,
    policeSpeedBonus,
    paintings,
    heistDuration,
    minSimilarity,
    npcCount,
    museumSize,
    orchard,
    school,
    bomb,
    train,
  } = (raw ?? {}) as Partial<SoloConfig>;
  const resolvedSize = museumSizeOptions.find((s) => s === museumSize) ?? "medium";
  return {
    mode: "solo",
    map: arenas.find((a) => a.id === map)?.id ?? arenas[0].id,
    target: validInt(target, ROUND_RANGE, 3),
    maxHp: validInt(maxHp, HEALTH_RANGE, 100),
    policeSpeedBonus: validInt(policeSpeedBonus, POLICE_SPEED_RANGE, DEFAULT_POLICE_BONUS),
    policeCount: validInt(policeCount, POLICE_RANGE, 1),
    ...(train ? { train: trainSettings(train) } : {}),
    ...(school ? { school: schoolSettings(school) } : {}),
    ...(orchard ? { orchard: gardenSettings(orchard) } : {}),
    ...(bomb ? { bomb: bombSettings(bomb) } : {}),
    paintings: validInt(paintings, PAINTING_RANGE, 4),
    heistDuration: validInt(heistDuration, DURATION_RANGE, 210),
    minSimilarity: validInt(minSimilarity, SIMILARITY_RANGE, 30),
    npcCount: validInt(npcCount, NPC_RANGE, defaultNpcsBySize[resolvedSize]),
    museumSize: resolvedSize,
  };
}
