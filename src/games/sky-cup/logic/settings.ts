import type { RulesSchema } from "@/core/game/rules-schema";

export const defaults = { duration: 90, target: 5, recharge: 10 };
export type Settings = typeof defaults;
const fields = [
  { key: "duration", label: "Thời gian", type: "number", min: 30, max: 300, step: 15, unit: "giây" },
  { key: "target", label: "Số bàn để thắng", type: "number", min: 1, max: 15, step: 1 },
  { key: "recharge", label: "Hồi tuyệt chiêu", type: "number", min: 3, max: 30, step: 1, unit: "giây" },
] as const;

export function normalize(raw: unknown) {
  const settings = { ...defaults };
  for (const { key, min, max, step } of fields) {
    const value = Number((raw as Partial<Settings> | null)?.[key]);
    if (Number.isFinite(value)) settings[key] = Math.min(max, Math.max(min, Math.round(value / step) * step));
  }
  return settings;
}
export const schema: RulesSchema = {
  fields,
  normalize,
  description: "Hết giờ hòa sẽ đá tiếp đến bàn thắng vàng.",
};
