export const maps = [
  { value: "school", label: "Trường học", caption: "Lớp học và phòng đọc" },
  {
    value: "voxel",
    label: "Thung lũng khối",
    caption: "Hang quặng và rừng vuông",
  },
  {
    value: "harbor",
    label: "Cảng hải tặc",
    caption: "Thuyền buồm và chợ bến tàu",
  },
  { value: "village", label: "Làng ninja", caption: "Cổng đỏ và phố đèn lồng" },
  {
    value: "gallery",
    label: "Phòng tranh",
    caption: "Ẩn mình trong tranh khổ lớn",
  },
] as const;
export type MapId = (typeof maps)[number]["value"];
export function mapInfo(value: unknown) {
  return maps.find((m) => m.value === value) ?? maps[0];
}
