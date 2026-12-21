import type { MapId } from "./catalog";

// Room names for the late-round whistle hint, picked by position.
const areas: Record<MapId, (x: number, z: number) => string> = {
  mansion: (x, z) =>
    z > 24 ? x < 0 ? "Sân khấu" : "Phòng thay đồ" :
    z > 12 ? x < 4 ? "Phòng tranh" : "Phòng ngủ" :
    x < -7
      ? z < -5 ? "Thư viện" : z < 0 ? "Hành lang phía tây" : "Phòng khách xanh"
      : x > 7
        ? z < -5 ? "Phòng ăn" : z < 0 ? "Hành lang phía đông" : "Phòng giặt"
        : z < -11 ? "Ban công cầu thang" : z < 1.6 ? "Sảnh lớn" : "Hành lang sau",
  farm: (x, z) =>
    z > 25 ? x < 4 ? "Vườn táo" : "Lán đóng hàng" :
    z > 15 ? x < -8 ? "Chuồng gà" : x > 8 ? "Nhà kính" : "Vườn rau" :
    x > 5 && z < -5
      ? "Chuồng đỏ"
      : x < -11 && z < -6
        ? "Kho thức ăn"
        : x < -6 && z > 0
          ? "Chuồng bò"
          : z > 6
            ? "Bãi máy cày"
            : "Đồng cỏ",
  backrooms: (x, z) =>
    z > 13 ? "Văn phòng lưu trữ" :
    x > -9 && x < 8 && z > -7 && z < 1.5
      ? "Sảnh cột trắng"
      : z < -7
        ? x < 0 ? "Mê cung tây bắc" : "Mê cung đông bắc"
        : x < 0 ? "Mê cung tây nam" : "Mê cung đông nam",
  sewer: (x, z) =>
    z > 13 ? "Khu bồn lọc" :
    z < -5
      ? "Đường hầm ống lớn"
      : z > 2
        ? "Kênh nước"
        : x < -8 ? "Phòng bơm" : x > 8 ? "Kho thùng phuy" : "Buồng giao nhau",
  hotel: (x, z) =>
    z > 13 ? "Sảnh băng" :
    z > 5
      ? x < 0 ? "Phòng ngủ phía tây" : "Phòng ngủ phía đông"
      : z > 2
        ? "Hành lang phòng"
        : x < -9 ? "Quán cà phê" : x > 9 ? "Phòng hành lý" : "Sảnh lễ tân",
};
export function areaHint(map: MapId, x: number, z: number) {
  return areas[map](x, z);
}
// Solo practice: name, x, z and the shade index of the computer hider.
type Spot = [string, number, number, number];
const spots: Record<MapId, Spot[]> = {
  mansion: [
    ["Mực", -5.6, -4.6, 16],
    ["Nắng", 3.2, -12, 1],
    ["Bi", -12, -5.4, 2],
    ["Kem", 12.4, 4.4, 7],
    ["Mây", -12.6, 8.6, 11],
    ["Lá", 3, 9.6, 12],
  ],
  farm: [
    ["Mực", -6.6, -11.4, 4],
    ["Nắng", 11, -7.2, 6],
    ["Bi", -14.6, -9.6, 12],
    ["Kem", -11, 7.4, 6],
    ["Mây", 6.6, 10.2, 13],
    ["Lá", 14.6, 3.6, 12],
  ],
  backrooms: [
    ["Mực", -4.4, -3.2, 4],
    ["Nắng", 6.6, 0.2, 6],
    ["Bi", -13.6, -10, 12],
    ["Kem", 14, 10.4, 6],
    ["Mây", -12, 6.4, 13],
    ["Lá", 12, -10.6, 12],
  ],
  sewer: [
    ["Mực", -5.4, -6.6, 4],
    ["Nắng", 12.2, -1.2, 6],
    ["Bi", -13.4, -3.6, 12],
    ["Kem", -10, -11.6, 6],
    ["Mây", 5, 8.4, 13],
    ["Lá", -6, 11, 12],
  ],
  hotel: [
    ["Mực", -2.2, -8.4, 4],
    ["Nắng", 13, -10.6, 6],
    ["Bi", -13.6, -4, 12],
    ["Kem", -4.4, 8.2, 6],
    ["Mây", 10.6, 9.4, 13],
    ["Lá", 6.4, 3.4, 12],
  ],
};
export function practiceSpots(map: MapId) {
  return spots[map];
}
