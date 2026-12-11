import type { RuleField, RulesSchema } from "@/core/game/rules-schema";

export const WHITE = {
  dragon: "Sảnh rồng 3 đến A", fourTwos: "Tứ quý 2", sixPairs: "Sáu đôi",
  fiveInRow: "Năm đôi thông", spadeRun: "Bốn đôi thông có 3♠", fourThrees: "Tứ quý 3 ván đầu",
};
export type White = keyof typeof WHITE;
export const whiteOrder = Object.keys(WHITE) as White[];

const defaults = {
  seconds: 20,
  rank21: 1, rank22: -1,
  rank31: 2, rank32: 0, rank33: -2,
  rank41: 3, rank42: 1, rank43: -1, rank44: -3,
  whiteWin: 2, chopBlack: 1, chopRed: 2, chopThree: 3, chopFour: 4, chopQuad: 4,
  rotBlack: 1, rotRed: 2, rotThree: 3, rotFour: 4, rotQuad: 4, shutout: 2,
};
type PointKey = keyof typeof defaults;
export type Settings = Record<PointKey, number> & {
  outside: "on" | "off"; white: "on" | "off"; cong: "on" | "off"; priority: White[];
};
const labels: Record<PointKey, string> = {
  seconds: "Thời gian mỗi lượt (giây)",
  rank21: "2 người · thắng", rank22: "2 người · thua",
  rank31: "3 người · hạng 1", rank32: "3 người · hạng 2", rank33: "3 người · hạng 3",
  rank41: "4 người · hạng 1", rank42: "4 người · hạng 2", rank43: "4 người · hạng 3", rank44: "4 người · hạng 4",
  whiteWin: "Tới trắng · điểm nhận từ mỗi đối thủ",
  chopBlack: "Chặt 2 đen", chopRed: "Chặt 2 đỏ", chopThree: "Chặt ba đôi thông",
  chopFour: "Chặt bốn đôi thông", chopQuad: "Chặt tứ quý",
  rotBlack: "Thối 2 đen", rotRed: "Thối 2 đỏ", rotThree: "Thối ba đôi thông",
  rotFour: "Thối bốn đôi thông", rotQuad: "Thối tứ quý", shutout: "Cóng",
};

const toggles = { outside: "Chặt ngoài lượt", white: "Tới trắng", cong: "Phạt cóng" };
const pointKeys = Object.keys(defaults) as PointKey[];
const toggleKeys = Object.keys(toggles) as (keyof typeof toggles)[];
const numberFields = pointKeys.map((key) => ({
  key, type: "number" as const, label: labels[key], step: 1,
  min: key === "seconds" ? 5 : key.startsWith("rank") ? -100 : 0,
  max: key === "seconds" ? 120 : 100,
}));

export function normalizeSettings(value: unknown): Settings {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const settings: Settings = { ...defaults, outside: "on", white: "on", cong: "on", priority: [...whiteOrder] };
  for (const { key, min, max } of numberFields) {
    const number = raw[key];
    if (typeof number === "number" && Number.isFinite(number)) settings[key] = Math.min(max, Math.max(min, Math.round(number)));
  }
  for (const key of toggleKeys) if (raw[key] === "off") settings[key] = "off";
  if (Array.isArray(raw.priority) && raw.priority.length === whiteOrder.length &&
      whiteOrder.every((key) => (raw.priority as unknown[]).includes(key))) settings.priority = [...raw.priority];
  return settings;
}

export const settingsSchema: RulesSchema = {
  normalize: normalizeSettings,
  fields: [
    ...toggleKeys.map((key): RuleField => ({
      key, label: toggles[key], type: "choice",
      choices: [{ value: "on", label: "Bật" }, { value: "off", label: "Tắt" }],
    })),
    {
      key: "priority", label: "Ưu tiên tới trắng", type: "order", enabledWhen: { key: "white", value: "on" },
      choices: whiteOrder.map((value) => ({ value, label: WHITE[value] })),
    },
    ...numberFields,
  ],
};
