import type { RulesSchema } from "@/core/game/rules-schema";
export const maps = [
  { value: "oak", label: "Rừng Sồi", caption: "Đường mòn giữa rừng thu" },
  { value: "snow", label: "Đồi Tuyết", caption: "Rặng thông và đá băng" },
  {
    value: "bloom",
    label: "Thung Lũng Anh Đào",
    caption: "Vườn hoa vòng cung",
  },
  { value: "glow", label: "Rừng Đom Đóm", caption: "Nấm sáng giữa sương lam" },
] as const;
export type MapId = (typeof maps)[number]["value"];
export function selectedMap(raw: unknown): MapId {
  return (
    maps.find((m) => m.value === (raw as { map?: unknown })?.map)?.value ??
    "oak"
  );
}
export const schema: RulesSchema = {
  fields: [
    {
      type: "choice",
      key: "map",
      label: "Chọn bản đồ",
      choices: maps.map((m) => ({
        ...m,
        preview: "/games/mist-herd/" + m.value + ".svg",
      })),
    },
  ],
  normalize: (raw) => ({ map: selectedMap(raw) }),
};
