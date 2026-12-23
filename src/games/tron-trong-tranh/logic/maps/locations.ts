import type { MapId } from "./catalog";

// Room names for the late-round whistle hint, picked by position.
const areas: Record<MapId, (x: number, z: number) => string> = {
  mansion: (x, z) => {
    if (z >= -1 && z <= 4) return "Hành lang xanh";
    if (z < -1) {
      if (x < -8) return "Nhà bếp";
      if (x > 8) return "Phòng khách xanh";
      return "Đại sảnh tiệc";
    }
    // South wing (z > 4)
    if (x < -8) return "Nhà vệ sinh";
    if (x > 4) return "Kho gạch";
    return "Thư viện";
  },
  farm: (x, z) =>
    x >= 3.5 && z <= -7.4
      ? "Chuồng đỏ"
      : z <= -5
        ? "Bãi rơm & Silo"
        : x <= -5.4
          ? "Bãi bò cắt gỗ"
          : z >= 5.5 && x <= 6.6
            ? "Vườn bí ngô"
            : x >= 6.6
              ? "Bãi máy cày"
              : "Đồng cỏ",
  backrooms: (x, z) =>
    x >= 11.5
      ? "Hành lang Đỏ Level !"
      : z >= 6
        ? x < 3.5
          ? "Hồ bơi Poolrooms"
          : "Phòng học tối"
        : x <= -9.2
          ? "Mê cung vàng"
          : "Sảnh vàng Level 0",
  sewer: (x, z) =>
    z >= 13
      ? "Hầm bồn lọc"
      : z <= -5
        ? "Đường hầm ống lớn"
        : z >= 2.6
          ? "Kênh nước bùn"
          : Math.abs(x) >= 8.5
            ? "Kho ống thép"
            : "Buồng giao nhau",
  hotel: (x, z) =>
    z >= 5.6
      ? x >= 8
        ? "Phòng tắm rượu vang"
        : "Phòng ngủ cánh cụt"
      : z >= 2.5
        ? "Hành lang caro"
        : x <= -8.8
          ? "Quầy lễ tân"
          : x >= 8.8
            ? "Phòng hành lý"
            : "Đại sảnh cánh cụt",
};
export function areaHint(map: MapId, x: number, z: number, y = 0) {
  if (map === "mansion") {
    if (z >= -1 && z <= 4 && x <= -2 && y >= 3.45) return "Phòng giặt";
    if (z < -1 && Math.abs(x) <= 8 && y >= 3.45) return "Ban công tiệc";
    if (z < -1 && x > 8 && y >= 2.65) return "Gác phòng khách";
  }
  if (map === "farm" && x >= 3 && x <= 15 && z <= -14 && z >= -18 && y >= 2.95)
    return "Gác cỏ";
  if (map === "hotel" && z <= -15.8 && Math.abs(x) < 9 && y >= 3.55)
    return "Ban công lễ tân";
  if (map === "sewer" && z > 13 && y >= 3.55) return "Cầu bảo trì";
  return areas[map](x, z);
}
// Solo practice: name, x, z, shade index, and optional floor elevation y.
type Spot = [string, number, number, number, number?];
const spots: Record<MapId, Spot[]> = {
  mansion: [
    ["Mực", 4.6, -13.1, 16],
    ["Nắng", -11.2, 1.8, 1, 3.6],
    ["Bi", -12.85, -12.2, 2],
    ["Kem", 12.1, -8.8, 7],
    ["Mây", -12.6, 6.4, 11],
    ["Lá", -2.0, 6.4, 12],
    ["Gió", 12.0, 8.6, 5],
    ["Sương", 6.8, -11.4, 10, 3.6],
  ],
  farm: [
    ["Mực", -5.2, -11.4, 4],
    ["Nắng", 10.0, -11.4, 6],
    ["Bi", -10.8, 1.4, 12],
    ["Kem", -3.0, 4.2, 6],
    ["Mây", 7.8, 3.2, 13],
    ["Lá", 6.2, -15.4, 12, 3.0],
  ],
  backrooms: [
    ["Mực", -3.4, -12.6, 4],
    ["Nắng", 5.8, -8.2, 6],
    ["Bi", -12.6, -12.8, 12],
    ["Kem", -3.8, 14.2, 6],
    ["Mây", 7.0, 10.5, 13],
    ["Lá", 13.8, -3.2, 12],
  ],
  sewer: [
    ["Mực", -5.2, -8.2, 4],
    ["Nắng", 13.8, -8.4, 6],
    ["Bi", -12.8, -7.8, 12],
    ["Kem", -6.2, 11.2, 6],
    ["Mây", 2.2, 16.0, 13],
    ["Lá", -3.8, 17.5, 12, 3.6],
  ],
  hotel: [
    ["Mực", -3.4, -14.2, 4],
    ["Nắng", 12.2, -7.8, 6],
    ["Bi", -12.6, -13.2, 12],
    ["Kem", -11.4, 8.2, 6],
    ["Mây", 11.6, 8.8, 13],
    ["Lá", 0, -17.0, 12, 3.6],
  ],
};
export function practiceSpots(map: MapId) {
  return spots[map];
}
