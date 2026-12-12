import type { RulesSchema } from "@/core/game/rules-schema";

export const defaults = { gravity: 100, damage: 100, knockback: 150, ghost: "on", time: 180 };
export type Settings = typeof defaults;
const numericFields = [
  { key: "gravity", label: "Trọng lực", min: 30, max: 180, step: 10, unit: "%" },
  { key: "damage", label: "Sát thương", min: 0, max: 200, step: 10, unit: "%" },
  { key: "knockback", label: "Lực đánh bay", min: 50, max: 250, step: 10, unit: "%" },
  { key: "time", label: "Thời gian", min: 180, max: 600, step: 60, unit: "giây" },
] as const;

export function normalize(raw: unknown): Settings {
  const source = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const settings = { ...defaults, ghost: source.ghost === "off" ? "off" : "on" };
  for (const { key, min, max } of numericFields) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) settings[key] = Math.min(max, Math.max(min, value));
  }
  return settings;
}

export const schema: RulesSchema = {
  fields: [
    ...numericFields.map(field => ({ ...field, type: "number" as const })),
    { key: "ghost", label: "Hóa ma sau khi bị loại", type: "choice", choices: [{ value: "on", label: "Bật" }, { value: "off", label: "Tắt" }] },
  ],
  normalize,
};
