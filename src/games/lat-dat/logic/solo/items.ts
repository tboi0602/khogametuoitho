import type { Vec } from "../math";

function item(
  name: string,
  baseDamage: number,
  mass: number,
  momentumMultiplier: number,
  knockbackForce: number,
  throwSpeedMultiplier: number,
  maxDamage: number,
  weight: number,
  size: Vec,
  handle = 0,
) {
  return {
    name,
    baseDamage,
    mass,
    momentumMultiplier,
    knockbackForce,
    throwSpeedMultiplier,
    maxDamage,
    weight,
    size,
    handle,
  };
}

// Full collider sizes in metres, handles measured along the local Z axis.
export const items = {
  pebble: item("Đá nhỏ", 6, 0.8, 1.1, 1.6, 1.45, 22, 20, [0.36, 0.36, 0.36]),
  brick: item("Gạch", 9, 1.5, 1, 2.2, 1.15, 29, 15, [0.28, 0.2, 0.46]),
  crate: item("Thùng gỗ", 7, 3, 0.65, 3.8, 0.8, 28, 9, [0.73, 0.73, 0.73], -0.29),
  boulder: item("Tảng đá", 14, 5, 0.8, 3.5, 0.65, 42, 6, [0.84, 0.84, 0.84], -0.29),
  stick: item("Gậy gỗ", 8, 1.3, 1, 2.8, 1, 24, 17, [0.15, 0.15, 1.35], -0.5),
  pipe: item("Ống sắt", 12, 2.5, 1.1, 3.2, 0.9, 36, 11, [0.16, 0.16, 1.4], -0.5),
  pan: item("Chảo", 10, 2, 1, 3.8, 0.95, 30, 7, [0.51, 0.16, 1.1], -0.42),
  bat: item("Gậy bóng chày", 6, 1.5, 0.55, 9, 1.05, 18, 7, [0.19, 0.19, 1.52], -0.57),
  hammer: item("Búa tạ", 9, 6, 0.35, 8, 0.55, 24, 5, [0.16, 0.16, 1.64], -0.6),
  shield: item("Khiên húc", 4, 4, 0.25, 9.5, 0.6, 14, 3, [1.08, 1.17, 0.25], -0.12),
  longsword: item("Kiếm dài", 13, 2.1, 1.15, 3.5, 0.92, 38, 12, [0.18, 0.1, 1.86], -0.71),
  shortsword: item("Kiếm ngắn", 10, 1.1, 1.25, 2.3, 1.26, 29, 14, [0.18, 0.09, 1.04], -0.34),
  katana: item("Kiếm cong", 12, 1.65, 1.28, 3, 1.05, 36, 8, [0.13, 0.09, 1.64], -0.59),
  dagger: item("Dao găm", 9, 0.75, 1.3, 1.6, 1.55, 25, 12, [0.16, 0.09, 0.68], -0.2),
  axe: item("Rìu chiến", 14, 3.1, 1, 4.6, 0.85, 40, 9, [0.58, 0.16, 1.38], -0.46),
  doubleAxe: item("Rìu hai lưỡi", 15, 4.6, 0.85, 5.2, 0.69, 44, 6, [0.94, 0.18, 1.7], -0.63),
  mallet: item("Búa gỗ", 8, 2.6, 0.8, 6.8, 0.93, 27, 11, [0.66, 0.37, 1.17], -0.4),
  mace: item("Chùy gai", 13, 3.5, 0.93, 5.6, 0.8, 38, 7, [0.48, 0.48, 1.43], -0.52),
  spear: item("Giáo dài", 11, 1.8, 1.1, 3.9, 1.2, 34, 9, [0.2, 0.14, 2.16], -0.55),
  trident: item("Đinh ba", 12, 2.7, 1, 4.3, 0.94, 37, 6, [0.5, 0.14, 2.04], -0.61),
  shovel: item("Xẻng", 10, 2.3, 0.95, 4.5, 0.92, 33, 9, [0.42, 0.14, 1.56], -0.55),
  wrench: item("Cờ lê", 12, 2.25, 1.05, 3, 1.12, 34, 10, [0.36, 0.14, 0.91], -0.28),
  pin: item("Cây cán bột", 8, 1.7, 0.88, 4.2, 1.13, 27, 11, [0.24, 0.24, 1.12], -0.45),
  broom: item("Chổi rơm", 5, 1.25, 0.9, 6, 1.1, 20, 13, [0.48, 0.21, 1.84], -0.56),
  racket: item("Vợt tennis", 6, 1.1, 0.8, 7.6, 1.13, 21, 12, [0.62, 0.12, 1.27], -0.46),
  fish: item("Cá thu", 7, 1.95, 0.95, 5.5, 1.18, 27, 13, [0.36, 0.3, 1.12], -0.3),
  slipper: item("Dép tổ ong", 7, 0.65, 1.2, 4.6, 1.7, 22, 14, [0.34, 0.18, 0.69], -0.18),
  umbrella: item("Ô cán cong", 6, 1.4, 0.85, 5.2, 1.15, 25, 10, [0.33, 0.33, 1.47], -0.48),
  club: item("Đùi gà", 8, 2.4, 0.75, 6.1, 1, 28, 9, [0.55, 0.55, 1.23], -0.42),
  paddle: item("Mái chèo", 7, 1.85, 0.82, 6.5, 1, 26, 11, [0.41, 0.15, 1.92], -0.63),
};
export type ItemKind = keyof typeof items;
export const kinds = Object.keys(items) as ItemKind[];
