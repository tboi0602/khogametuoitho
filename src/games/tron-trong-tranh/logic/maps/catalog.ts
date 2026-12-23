export const maps = [
  {
    value: "mansion",
    label: "Dinh thự",
    caption: "8 phòng · Đại sảnh tiệc, hành lang Damask, phòng giặt, bếp & kho gạch",
  },
  {
    value: "farm",
    label: "Nông trại",
    caption: "Studio nông trại trong nhà · Bò cắt gỗ, đống rơm, chuồng đỏ, mây treo & vườn bí ngô",
  },
  {
    value: "backrooms",
    label: "Backrooms",
    caption: "Level 0 tường vàng · Hồ bơi gạch trắng Poolrooms, phòng học tối & hành lang đỏ Level !",
  },
  {
    value: "sewer",
    label: "Cống ngầm",
    caption: "Hầm vòm gạch cổ · Kênh bùn, ống cống cong, graffiti, bao cát & cầu lưới đèn tím neon",
  },
  {
    value: "hotel",
    label: "Khách sạn cánh cụt",
    caption: "Đại sảnh xanh hoàng gia · Tượng cánh cụt khổng lồ, thú bông, ban công tiệc & phòng tắm rượu vang",
  },
] as const;
export type MapId = (typeof maps)[number]["value"];
export function mapInfo(value: unknown) {
  return maps.find((m) => m.value === value) ?? maps[0];
}
