export const maps = [
  { value: "mansion", label: "Dinh thự", caption: "Sảnh lớn, thư viện và phòng giặt" },
  { value: "farm", label: "Nông trại", caption: "Chuồng bò, kho cỏ và đồng xanh" },
  { value: "backrooms", label: "Backrooms", caption: "Mê cung văn phòng vàng vô tận" },
  { value: "sewer", label: "Cống ngầm", caption: "Đường hầm, ống lớn và kênh nước" },
  { value: "hotel", label: "Khách sạn cánh cụt", caption: "Sảnh băng, quán cà phê và phòng ngủ" },
] as const;
export type MapId = (typeof maps)[number]["value"];
export function mapInfo(value: unknown) {
  return maps.find((m) => m.value === value) ?? maps[0];
}
