import { maps, mapInfo } from "./maps/catalog";
import type { RulesSchema } from "@/core/game/rules-schema";
const modes = ["standard", "oni", "double"] as const;
type Mode = (typeof modes)[number];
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
    mode: modes.includes(v?.mode as Mode) ? (v?.mode as Mode) : "standard",
    // As in the original: one seeker, except Double which starts with two.
    seekers: v?.mode === "double" ? 2 : 1,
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
      key: "mode",
      label: "Chế độ",
      type: "choice",
      choices: [
        { value: "standard", label: "Thường", caption: "1 người tìm · bị bắt là bị loại" },
        {
          value: "oni",
          label: "Increasing Oni",
          caption: "1 người tìm · bị bắt sẽ thành người tìm",
        },
        { value: "double", label: "Double", caption: "2 người tìm ngay từ đầu" },
      ],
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
