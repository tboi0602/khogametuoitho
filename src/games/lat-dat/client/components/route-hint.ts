import { gateId, HOLD_TIME } from "../../logic/levels/cloud-relays";
import { stageOf } from "../../logic/levels/personal-flags";
import type { Level } from "../../logic/levels/cloud-isle";
import type { RacerView, View } from "../../logic/rules";
import { readBody } from "../../logic/snapshot";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";

export function routeHint(level: Level, view: View, me: RacerView) {
  if (!level.route || me.flag === undefined || me.fin !== null) return "";
  const cp = me.flag,
    section = Math.floor(stageOf(cp) / 4);
  const latch = view.latches[gateId(section)];
  if (cp >= 16) return "Đã nối nút xanh · Búa chậm lại cho cả đội";
  if (cp % 4 === 1) {
    if (me.shortcut) return "Đã qua vòng · Thả tay trên bãi đáp trước cổng";
    const z = readBody(me.b, PART_INDEX.pelvis).z;
    if (z >= level.checkpoints[cp + 2].zone.min[2]) return "Hụt vòng · Quay lại đảo bên hoặc Esc để về cờ";
    return me.flying ? "Lái qua giữa vòng vàng · Thả tay để đáp" : "Đảo tím hãm búa · Bay qua vòng để đi tắt";
  }
  if (cp % 4 === 2) return latch.near ? "Búa đã chậm · Tranh thủ qua cầu" : "Canh nhịp búa đỏ · Nhảy hoặc chờ bạn hãm";
  if (cp % 4 !== 3) return "";
  if (latch.locked) return cp === 15 ? "Né búa · Thả cánh trước vành xoay" : "Cổng đã mở · Giữ nút xanh để hãm búa";
  if (latch.held > 0) return "Giữ nguyên · " + Math.floor((10 * latch.held) / HOLD_TIME) * 10 + "%";
  if (latch.near) return "Đã giữ nút xanh · Đứng lên nút vàng";
  if (latch.far) return "Còn nút xanh · Nhờ bạn hoặc kê bao";
  return "Giữ hai nút bằng người hoặc bao cát";
}
