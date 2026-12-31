import { destinations } from "../maps/school/plan";
import type { Campus, Pose } from "./movement";

// Keep at least one hider near the starting courtyard. Draw the others without replacement across the campus.
const nearby = ["Gốc bàng", "Bục phát biểu", "Hiên Hội đồng", "Cầu thang", "Cỏ trước sảnh"];
const further = [
  "Lớp A",
  "Hóa học",
  "Sinh học",
  "Phòng Đội",
  "Âm nhạc",
  "Phòng Thiết bị",
  "Mô hình trường",
  "Trong thư viện",
  "Sau quầy",
  "Bàn đá",
  "Sân bóng chuyền",
  "Cổng học sinh",
  "Máy tính",
  "Vườn thuốc",
  "Lớp trên lầu",
  "Bàn trà",
];
export function hidingPlaces(space: Campus, count: number, random: () => number) {
  function candidates(labels: string[]) {
    return destinations
      .filter((p) => labels.includes(p.label))
      .flatMap((p) => {
        const y = space.floorAt(p.x, p.z, p.y);
        if (y === null || Math.abs(p.y - y) > 0.2) return [];
        return [{ x: p.x, y, z: p.z, yaw: p.yaw, pitch: p.pitch }];
      });
  }
  function take<T>(choices: T[]) {
    return choices.splice(Math.floor(random() * choices.length), 1)[0];
  }
  const places: Pose[] = [take(candidates(nearby))];
  const cupboards = space.panels.flatMap(({ cabinet: p }) => {
    if (!p) return [];
    const { x, z } = p;
    const y = space.floorAt(x, z, p.y);
    if (y === null) return [];
    return [{ x, y, z, yaw: Math.PI - (p.turn * Math.PI) / 2, pitch: 0 }];
  });
  if (count > 1 && cupboards.length) places.push(take(cupboards));
  const pool = candidates(further);
  while (places.length < count) places.push(take(pool));
  return places;
}
