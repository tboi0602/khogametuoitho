import type { RuleField, RulesSchema } from "@/core/game/rules-schema";
import type { RulesConfig } from "./types";
import { ALL_CATEGORY_IDS, isWordCategoryId, WORD_CATEGORIES } from "./words/categories";

export const DEFAULT_RULES: RulesConfig = {
  mode: "classic",
  rounds: 3,
  parts: 4,
  drawSeconds: 80,
  pickSeconds: 15,
  hints: 3,
  choices: "3",
  level: "mixed",
  categories: [...ALL_CATEGORY_IDS],
  customWords: [],
  customMode: "mix",
};

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

export function normalizeSettings(value: unknown): RulesConfig {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const categories = Array.isArray(raw.categories)
    ? raw.categories.filter(isWordCategoryId)
    : [...ALL_CATEGORY_IDS];

  const customWords = Array.isArray(raw.customWords)
    ? raw.customWords
        .filter((x): x is string => typeof x === "string")
        .map((s) => s.trim().slice(0, 26))
        .filter((s) => s.length >= 2)
        .slice(0, 100)
    : [];

  return {
    mode: raw.mode === "relay" || raw.mode === "stitch" ? raw.mode : "classic",
    rounds: clampInt(raw.rounds, DEFAULT_RULES.rounds, 1, 10),
    parts: clampInt(raw.parts, DEFAULT_RULES.parts, 2, 8),
    drawSeconds: clampInt(raw.drawSeconds, DEFAULT_RULES.drawSeconds, 30, 180),
    pickSeconds: clampInt(raw.pickSeconds, DEFAULT_RULES.pickSeconds, 10, 30),
    // Older rooms saved 0 before automatic hints were available.
    hints: raw.hints === 0 ? DEFAULT_RULES.hints : clampInt(raw.hints, DEFAULT_RULES.hints, 1, 3),
    choices: raw.choices === "1" ? "1" : "3",
    level: raw.level === "easy" ? "easy" : "mixed",
    categories: categories.length > 0 ? [...new Set(categories)] : [...ALL_CATEGORY_IDS],
    customWords,
    customMode: raw.customMode === "only" ? "only" : "mix",
  };
}

const fields: readonly RuleField[] = [
  {
    key: "mode",
    label: "Chế độ",
    type: "choice",
    choices: [
      { value: "classic", label: "Vẽ đoán từ" },
      { value: "relay", label: "Tam sao thất bản" },
      { value: "stitch", label: "Vẽ nối tiếp" },
    ],
  },
  { key: "rounds", label: "Số vòng", enabledWhen: { key: "mode", value: "classic" }, type: "number", min: 1, max: 10, step: 1 },
  { key: "parts", label: "Số phần mỗi tranh", enabledWhen: { key: "mode", value: "stitch" }, type: "number", min: 2, max: 8, step: 1 },
  { key: "drawSeconds", label: "Thời gian vẽ", type: "number", min: 30, max: 180, step: 10, unit: "giây" },
  {
    key: "choices",
    label: "Số từ để chọn",
    type: "choice",
    choices: [
      { value: "1", label: "1 từ" },
      { value: "3", label: "3 từ" },
    ],
  },
  {
    key: "level",
    label: "Độ khó",
    type: "choice",
    choices: [
      { value: "easy", label: "Dễ" },
      { value: "mixed", label: "Dễ + vừa" },
    ],
  },
  {
    key: "categories",
    label: "Danh mục",
    type: "multi",
    choices: WORD_CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
  },
];

export const settingsSchema: RulesSchema = {
  normalize: normalizeSettings,
  fields,
  description: "Mỗi vòng mọi người đều vẽ một lượt. Từ đã vẽ tự động loại khỏi kho ở các ván sau.",
};
