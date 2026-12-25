import labels from "./category-labels.json";

export type WordCategoryId = keyof typeof labels;

export const ALL_CATEGORY_IDS = Object.keys(labels) as readonly WordCategoryId[];
export const WORD_CATEGORIES = ALL_CATEGORY_IDS.map((id) => ({ id, label: labels[id] }));
export const CATEGORY_LABELS = { ...labels, custom: "Từ riêng" };

export function isWordCategoryId(value: unknown): value is WordCategoryId {
  return typeof value === "string" && (ALL_CATEGORY_IDS as readonly string[]).includes(value);
}
