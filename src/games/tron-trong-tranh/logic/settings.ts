import { maps, mapInfo } from "./maps/catalog";
import type { RulesSchema } from "@/core/game/rules-schema";
export function settings(raw: unknown) {
  const v = raw as Record<string, unknown> | null;
  function seconds(key: string, defaultValue: number) {
    const n = v?.[key];
    return typeof n === "number" && Number.isFinite(n)
      ? Math.max(30, Math.min(240, Math.round(n)))
      : defaultValue;
  }
  return {
    map: mapInfo(v?.map).value,
    hide: seconds("hide", 90),
    seek: seconds("seek", 120),
  };
}
export const schema: RulesSchema = {
  normalize: settings,
  fields: [
    {
      key: "map",
      label: "Bản đồ",
      type: "choice",
      choices: maps.map((m) => ({
        ...m,
        preview: "/games/tron-trong-tranh/maps/" + m.value + ".webp",
      })),
    },
    {
      key: "hide",
      label: "Thời gian tô màu",
      type: "number",
      min: 30,
      max: 240,
      step: 15,
      unit: "giây",
    },
    {
      key: "seek",
      label: "Thời gian tìm",
      type: "number",
      min: 30,
      max: 240,
      step: 15,
      unit: "giây",
    },
  ],
};
