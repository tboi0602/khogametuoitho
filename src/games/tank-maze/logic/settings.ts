import { WEAPON_KINDS, WEAPONS } from "./weapons";
import type { RulesSchema } from "@/core/game/rules-schema";
import type { WeaponKind } from "./types";

export type RoomRules = { roundSeconds: number; winningScore: number; weapons: WeaponKind[]; speedPreset: string; moveSpeed: number; turnSpeed: number; pickupSeconds: number };
export const DEFAULT_RULES: RoomRules = { roundSeconds: 0, winningScore: 0, weapons: [...WEAPON_KINDS], speedPreset: "normal", moveSpeed: 105, turnSpeed: 3.2, pickupSeconds: 2.8 };
const presets: Record<string, { moveSpeed: number; turnSpeed: number }> = {
  normal: { moveSpeed: 105, turnSpeed: 3.2 }, fast: { moveSpeed: 140, turnSpeed: 4 }, veryFast: { moveSpeed: 180, turnSpeed: 5 },
};
const bounded = (raw: unknown, min: number, max: number, fallback: number) => typeof raw === "number" && Number.isFinite(raw) ? Math.max(min, Math.min(max, raw)) : fallback;
export function parseRoomRules(raw: unknown): RoomRules {
  const value = raw && typeof raw === "object" ? raw as Partial<RoomRules> : {};
  const speedPreset = ["normal", "fast", "veryFast", "custom"].includes(value.speedPreset!) ? value.speedPreset! : "normal";
  return {
    roundSeconds: value.roundSeconds === 0 || value.roundSeconds == null ? 0 : Math.round(bounded(value.roundSeconds, 10, 1800, 0)),
    winningScore: value.winningScore === 0 || value.winningScore == null ? 0 : Math.round(bounded(value.winningScore, 1, 100, 0)),
    weapons: Array.isArray(value.weapons) ? WEAPON_KINDS.filter((kind) => value.weapons!.includes(kind)) : [...WEAPON_KINDS],
    speedPreset,
    ...(presets[speedPreset] ?? { moveSpeed: bounded(value.moveSpeed, 40, 240, 105), turnSpeed: bounded(value.turnSpeed, 1, 7, 3.2) }),
    pickupSeconds: bounded(value.pickupSeconds, .5, 30, 2.8),
  };
}

export const RULES_SCHEMA: RulesSchema = {
  normalize: parseRoomRules,
  description: "Đổi luật trong phòng chờ sẽ hủy sẵn sàng của mọi người. Hết giờ còn nhiều xe: hòa vòng. Tắt tất cả vũ khí để chỉ dùng đạn thường. Chọn Tùy chỉnh trước khi nhập tốc độ riêng.",
  fields: [
    { key: "roundSeconds", type: "number", label: "Thời gian mỗi vòng", unit: "giây", min: 10, max: 1800, step: 1, unlimited: "Không giới hạn thời gian" },
    { key: "winningScore", type: "number", label: "Điểm thắng", min: 1, max: 100, step: 1, unlimited: "Chơi vô hạn" },
    { key: "speedPreset", type: "choice", label: "Tốc độ xe", choices: [{ value: "normal", label: "Bình thường" }, { value: "fast", label: "Nhanh" }, { value: "veryFast", label: "Rất nhanh" }, { value: "custom", label: "Tùy chỉnh" }] },
    { key: "moveSpeed", type: "number", label: "Tốc độ chạy", unit: "px/s", min: 40, max: 240, step: 1, enabledWhen: { key: "speedPreset", value: "custom" } },
    { key: "turnSpeed", type: "number", label: "Tốc độ xoay", unit: "rad/s", min: 1, max: 7, step: .1, enabledWhen: { key: "speedPreset", value: "custom" } },
    { key: "pickupSeconds", type: "number", label: "Xuất hiện vật phẩm mỗi", unit: "giây", min: .5, max: 30, step: .1 },
    { key: "weapons", type: "multi", label: "Vũ khí được xuất hiện", choices: WEAPON_KINDS.map((value) => ({ value, label: WEAPONS[value].name })) },
  ],
};
