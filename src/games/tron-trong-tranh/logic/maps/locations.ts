import type { MapId } from "./catalog";
import { campusArea } from "../campus";
const zones = {
  voxel: ["Hang quặng", "Đồi cỏ", "Rừng vuông", "Nhà gỗ"],
  harbor: [
    "Bến thuyền",
    "Kho hàng phía tây",
    "Kho hàng phía đông",
    "Chợ bến tàu",
  ],
  village: [
    "Cổng làng",
    "Dãy nhà phía tây",
    "Dãy nhà phía đông",
    "Phố đèn lồng",
  ],
  gallery: [
    "Sảnh tranh lớn",
    "Cánh tây phòng tranh",
    "Cánh đông phòng tranh",
    "Phòng triển lãm sau",
  ],
};
export function areaHint(map: MapId, x: number, z: number) {
  if (map === "school") return campusArea(x, z);
  return zones[map][z < -5 ? 0 : z > 4 ? 3 : x < 0 ? 1 : 2];
}
type Spot = [string, number, number, number];
const spots: Record<MapId, Spot[]> = {
  school: [
    ["Mực", -4, -4.42, 16],
    ["Nắng", 5.7, -4.48, 1],
    ["Bi", 0.2, 1.14, 2],
    ["Gió", 14.44, -2.75, 8],
    ["Kem", -5.8, 3.8, 7],
    ["Mây", -4.7, -8.55, 11],
    ["Bút", 22, 1.4, 9],
    ["Lá", -10.6, 3.75, 12],
    ["Cam", 9.45, 11.2, 7],
  ],
  voxel: [
    ["Mực", 0, -12.2, 4],
    ["Nắng", 3, -7.12, 6],
    ["Bi", -3, 3.32, 12],
    ["Kem", 5, 4.86, 6],
    ["Mây", 1.66, 7, 13],
    ["Lá", -9, -3, 12],
  ],
  harbor: [
    ["Mực", -7, -5.15, 5],
    ["Nắng", 7, -4.17, 13],
    ["Bi", 0.6, 4.88, 5],
    ["Kem", -10, 6.9, 7],
    ["Mây", 0, 8.9, 3],
    ["Lá", 10, 6.9, 8],
  ],
  village: [
    ["Mực", -2.2, -7.49, 7],
    ["Nắng", 6, -1.62, 19],
    ["Bi", -12, 4.4, 15],
    ["Kem", 6, 7.63, 1],
    ["Mây", 9, -5.64, 15],
    ["Lá", -6, 5.41, 19],
  ],
  gallery: [
    ["Mực", -2.6, -7.62, 4],
    ["Nắng", 9.4, -8.64, 1],
    ["Bi", -9, -0.6, 7],
    ["Kem", 0.8, 3.37, 2],
    ["Mây", 10, 8.38, 10],
    ["Lá", 0.3, 10.62, 16],
  ],
};
export function practiceSpots(map: MapId) {
  return spots[map];
}
