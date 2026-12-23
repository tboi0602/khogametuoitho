import { maps, mapInfo } from "./maps/catalog";
import type { RulesSchema } from "@/core/game/rules-schema";
const modes = ["standard", "oni", "double"] as const;
type Mode = (typeof modes)[number];
const sizes = ["normal", "petit"] as const;
type Size = (typeof sizes)[number];
export function settings(raw: unknown) {
  const v = raw as Record<string, unknown> | null;
  function seconds(key: string, defaultValue: number) {
    const n = v?.[key];
    return typeof n === "number" && Number.isFinite(n)
      ? Math.max(30, Math.min(Number.MAX_SAFE_INTEGER, Math.round(n)))
      : defaultValue;
  }
  return {
    map: mapInfo(v?.map).value,
    mode: modes.includes(v?.mode as Mode) ? (v?.mode as Mode) : "standard",
    size: sizes.includes(v?.size as Size) ? (v?.size as Size) : "normal",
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
      key: "size",
      label: "Cỡ người trốn",
      type: "choice",
      choices: [
        { value: "normal", label: "Chuẩn 1:1", caption: "Cùng tầm vóc với người tìm (1,48 m)" },
        { value: "petit", label: "Nhỏ 0,5× (Petit)", caption: "Thu nhỏ một nửa để chui khe hẹp" },
      ],
    },
    {
      key: "hide",
      label: "Thời gian tô màu",
      type: "number",
      min: 30,
      step: 1,
      unit: "giây",
    },
    {
      key: "seek",
      label: "Thời gian tìm",
      type: "number",
      min: 30,
      step: 1,
      unit: "giây",
    },
  ],
};
