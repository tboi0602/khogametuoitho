import { selectedMap } from "./maps";

export const timers = [
  ["hide", "Hươu đi trốn", 10, 1, 60],
  ["day", "Thợ săn đi tìm", 90, 10, 600],
  ["night", "Hươu săn ngược", 25, 5, 180],
  ["respawn", "Quả mọc lại", 14, 1, 120],
  ["dash", "Hồi xì hơi", 7, 1, 60],
  ["call", "Hồi trêu chọc", 8, 2, 60],
] as const;
export const sizes = Array.from({ length: 9 }, (_, i) => i + 2);
export const fullWidth = 80;
export const mapSizes = [
  { width: 48, label: "Nhỏ" },
  { width: 64, label: "Vừa" },
  { width: fullWidth, label: "Lớn" },
] as const;
export function mapWidth(value: unknown) {
  return mapSizes.find((size) => size.width === value)?.width ?? fullWidth;
}
function integer(value: unknown, base: number, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : base;
}
export function settings(raw: unknown) {
  const config = (raw ?? {}) as Record<string, unknown>;
  const rows = Array.isArray(config.rows) ? config.rows : [];
  return {
    map: selectedMap(raw),
    mapSize: mapWidth(config.mapSize),
    barricade: config.barricade !== false,
    capacity: integer(config.capacity, 10, 2, 10),
    practice: integer(config.practice, 2, 2, 10),
    rows: sizes.map((size, i) => ({
      hunters: integer(rows[i]?.hunters, 1, 1, size - 1),
      npc: integer(rows[i]?.npc, Math.min(100, (size + 1) * 10), 0, 100),
    })),
    timers: Object.fromEntries(
      timers.map(([id, , base, min, max]) => [
        id,
        integer(
          (config.timers as Record<string, unknown>)?.[id],
          base,
          min,
          max,
        ),
      ]),
    ) as Record<(typeof timers)[number][0], number>,
  };
}
export type Config = ReturnType<typeof settings>;
