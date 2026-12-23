import type { RulesSchema } from "@/core/game/rules-schema";
export const maps = [
  { value: "oak", label: "Rừng Sồi", caption: "Đường mòn giữa rừng thu" },
  { value: "snow", label: "Đồi Tuyết", caption: "Hồ băng giữa các đồi thông" },
  {
    value: "bloom",
    label: "Thung Lũng Anh Đào",
    caption: "Đường vòng hồ giữa hai sườn đồi",
  },
  {
    value: "glow",
    label: "Rừng Đom Đóm",
    caption: "Đầm lầy và lối mòn giao nhau",
  },
  {
    value: "canyon",
    label: "Hẻm Đá Đỏ",
    caption: "Đường chữ S giữa hai vách sa thạch",
  },
  {
    value: "cove",
    label: "Vịnh Dừa",
    caption: "Sống đồi chia đôi hai vịnh cạn",
  },
  {
    value: "mangrove",
    label: "Rừng Ngập Mặn",
    caption: "Lạch nước uốn lượn và cầu ván qua rễ đước",
  },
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
        preview: "/games/mist-herd/" + m.value + "-vista.webp",
      })),
    },
  ],
  normalize: (raw) => ({ map: selectedMap(raw) }),
};
