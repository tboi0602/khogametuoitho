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

// Full collider sizes in metres (oversized slapstick proportions for hilarious third-person readability),
// handles measured along the local Z axis.
export const items = {
  pebble: item("Đá nhỏ", 6, 0.8, 1.1, 1.6, 1.45, 22, 20, [0.52, 0.52, 0.52]),
  brick: item("Gạch", 9, 1.5, 1, 2.2, 1.15, 29, 15, [0.42, 0.3, 0.68]),
  crate: item("Thùng gỗ", 7, 3, 0.65, 3.8, 0.8, 28, 9, [0.98, 0.98, 0.98], -0.4),
  boulder: item("Tảng đá", 14, 5, 0.8, 3.5, 0.65, 42, 6, [1.14, 1.14, 1.14], -0.42),
  stick: item("Gậy gỗ", 8, 1.3, 1, 2.8, 1, 24, 17, [0.22, 0.22, 2.24], -0.78),
  pipe: item("Ống sắt", 12, 2.5, 1.1, 3.2, 0.9, 36, 11, [0.24, 0.24, 2.28], -0.78),
  pan: item("Chảo", 10, 2, 1, 3.8, 0.95, 30, 7, [0.76, 0.24, 1.72], -0.66),
  bat: item("Gậy bóng chày", 6, 1.5, 0.55, 9, 1.05, 18, 7, [0.29, 0.29, 2.34], -0.84),
  hammer: item("Búa tạ", 9, 6, 0.35, 8, 0.55, 24, 5, [0.24, 0.24, 2.44], -0.88),
  shield: item("Khiên húc", 4, 4, 0.25, 9.5, 0.6, 14, 3, [1.46, 1.58, 0.34], -0.16),
  longsword: item("Kiếm dài", 13, 2.1, 1.15, 3.5, 0.92, 38, 12, [0.3, 0.15, 2.72], -1.04),
  shortsword: item("Kiếm ngắn", 10, 1.1, 1.25, 2.3, 1.26, 29, 14, [0.27, 0.14, 1.62], -0.54),
  katana: item("Kiếm cong", 12, 1.65, 1.28, 3, 1.05, 36, 8, [0.2, 0.14, 2.58], -0.94),
  dagger: item("Dao găm", 9, 0.75, 1.3, 1.6, 1.55, 25, 12, [0.24, 0.13, 1.08], -0.34),
  axe: item("Rìu chiến", 14, 3.1, 1, 4.6, 0.85, 40, 9, [0.86, 0.24, 2.14], -0.74),
  doubleAxe: item("Rìu hai lưỡi", 15, 4.6, 0.85, 5.2, 0.69, 44, 6, [1.36, 0.26, 2.48], -0.92),
  mallet: item("Búa gỗ", 8, 2.6, 0.8, 6.8, 0.93, 27, 11, [0.98, 0.54, 1.92], -0.68),
  mace: item("Chùy gai", 13, 3.5, 0.93, 5.6, 0.8, 38, 7, [0.72, 0.72, 2.18], -0.78),
  spear: item("Giáo dài", 11, 1.8, 1.1, 3.9, 1.2, 34, 9, [0.32, 0.22, 3.28], -0.92),
  trident: item("Đinh ba", 12, 2.7, 1, 4.3, 0.94, 37, 6, [0.78, 0.22, 3.12], -0.92),
  shovel: item("Xẻng", 10, 2.3, 0.95, 4.5, 0.92, 33, 9, [0.64, 0.22, 2.42], -0.84),
  wrench: item("Cờ lê", 12, 2.25, 1.05, 3, 1.12, 34, 10, [0.56, 0.22, 1.58], -0.52),
  pin: item("Cây cán bột", 8, 1.7, 0.88, 4.2, 1.13, 27, 11, [0.36, 0.36, 1.78], -0.68),
  broom: item("Chổi rơm", 5, 1.25, 0.9, 6, 1.1, 20, 13, [0.72, 0.3, 2.74], -0.86),
  racket: item("Vợt tennis", 6, 1.1, 0.8, 7.6, 1.13, 21, 12, [0.92, 0.18, 1.98], -0.72),
  fish: item("Cá thu", 7, 1.95, 0.95, 5.5, 1.18, 27, 13, [0.54, 0.45, 1.82], -0.5),
  slipper: item("Dép tổ ong", 7, 0.65, 1.2, 4.6, 1.7, 22, 14, [0.52, 0.27, 1.12], -0.32),
  umbrella: item("Ô cán cong", 6, 1.4, 0.85, 5.2, 1.15, 25, 10, [0.5, 0.5, 2.32], -0.78),
  club: item("Đùi gà", 8, 2.4, 0.75, 6.1, 1, 28, 9, [0.82, 0.82, 1.88], -0.66),
  paddle: item("Mái chèo", 7, 1.85, 0.82, 6.5, 1, 26, 11, [0.64, 0.22, 2.86], -0.92),
  // High-knockback explosive & rocket weapons designed for ring-outs.
  firecracker: item("Pháo cối", 7, 1.0, 0.9, 6.8, 1.32, 22, 14, [0.38, 0.38, 0.78]),
  cannon: item("Pháo xung kích", 10, 2.4, 0.75, 10.5, 1.08, 30, 11, [0.62, 0.62, 1.42], -0.46),
  dynamite: item("Thuốc nổ TNT", 8, 1.2, 0.9, 7.4, 1.25, 24, 14, [0.38, 0.38, 0.9]),
  bomb: item("Bom nổ", 11, 2.6, 0.75, 11.0, 1.05, 32, 11, [0.74, 0.74, 0.74]),
  bottleRocket: item("Pháo thăng thiên", 7, 0.95, 0.95, 7.6, 1.35, 22, 14, [0.32, 0.32, 1.38], -0.44),
  rocket: item("Pháo tên lửa", 11, 1.8, 0.8, 11.5, 1.4, 34, 11, [0.44, 0.44, 1.92], -0.6),
  coal: item("Than", 0, 0.75, 0, 0, 1.18, 0, 1, [0.5, 0.45, 0.49]),
  quarryCrate: item("Thùng gỗ nhỏ", 0, 1.9, 0, 0, 1, 0, 1, [0.62, 0.58, 0.62], -0.16),
};
export type ItemKind = keyof typeof items;
export const kinds = Object.keys(items) as ItemKind[];

export type ExplosiveSpec = {
  radius: number;
  kick: number;
  lift: number;
  damage: number;
  fuse: number;
  rocketSpeed?: number;
  impactTrigger: boolean;
};

export const explosiveSpecs: Partial<Record<ItemKind, ExplosiveSpec>> = {
  firecracker: { radius: 4.5, kick: 13.5, lift: 4.4, damage: 18, fuse: 0.9, impactTrigger: true },
  cannon: { radius: 6.4, kick: 18.5, lift: 5.8, damage: 28, fuse: 1.2, impactTrigger: true },
  dynamite: { radius: 5.0, kick: 14.5, lift: 4.8, damage: 22, fuse: 1.05, impactTrigger: true },
  bomb: { radius: 6.8, kick: 19.0, lift: 6.0, damage: 30, fuse: 1.25, impactTrigger: true },
  bottleRocket: { radius: 4.8, kick: 14.5, lift: 4.6, damage: 20, fuse: 1.5, rocketSpeed: 16.5, impactTrigger: true },
  rocket: { radius: 6.2, kick: 19.5, lift: 5.9, damage: 32, fuse: 1.8, rocketSpeed: 18.5, impactTrigger: true },
};
