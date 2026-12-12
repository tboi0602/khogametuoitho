import type { Weapon } from "./arena";

const unarmed = { primary: "Đấm", skill: "Lao đấm", cooldown: 2.2, interval: 0.34, reach: 72, damage: 12, tint: "#ffe2a4" };

export const weaponKit: Record<Weapon, typeof unarmed> = {
  hammer: { primary: "Quét búa", skill: "Phóng phản lực", cooldown: 3.2, interval: 0.5, reach: 106, damage: 24, tint: "#ff9b4a" },
  magnet: { primary: "Đạn từ", skill: "Đảo cực", cooldown: 3.4, interval: 0.64, reach: 170, damage: 13, tint: "#ff62a3" },
  hook: { primary: "Quăng móc", skill: "Giật xích", cooldown: 2.8, interval: 0.56, reach: 260, damage: 12, tint: "#80eeff" },
  vortex: { primary: "Đạn xoáy", skill: "Hố đen", cooldown: 4.8, interval: 0.6, reach: 214, damage: 15, tint: "#b696ff" },
  glove: { primary: "Đấm lò xo", skill: "Siêu bật", cooldown: 2.8, interval: 0.43, reach: 148, damage: 18, tint: "#ff6757" },
  portal: { primary: "Đạn pha", skill: "Cặp cổng", cooldown: 2.4, interval: 0.55, reach: 155, damage: 12, tint: "#55f0df" },
  chicken: { primary: "Quất gà", skill: "Gà nổi giận", cooldown: 3.1, interval: 0.36, reach: 92, damage: 11, tint: "#ffe362" },
  gravity: { primary: "Sóng nâng", skill: "Lật trọng lực", cooldown: 3.8, interval: 0.58, reach: 207, damage: 13, tint: "#7eacff" },
  frost: { primary: "Mảnh băng", skill: "Băng chấn", cooldown: 3.5, interval: 0.59, reach: 195, damage: 13, tint: "#9aebff" },
  tesla: { primary: "Tia điện", skill: "Điện liên hoàn", cooldown: 4.1, interval: 0.66, reach: 190, damage: 14, tint: "#fff38c" },
  rocket: { primary: "Pháo nổ", skill: "Pháo hoa chùm", cooldown: 4.5, interval: 0.8, reach: 238, damage: 23, tint: "#ff986b" },
  shield: { primary: "Húc khiên", skill: "Dựng khiên xung", cooldown: 4.0, interval: 0.52, reach: 86, damage: 16, tint: "#a9ff78" },
};

export function kitFor(weapon: Weapon | null) { return weapon ? weaponKit[weapon] : unarmed; }

const melee = {
  hammer: { reach: 46, radius: 12, weight: 1.44 },
  glove: { reach: 39, radius: 10, weight: 1.14 },
  chicken: { reach: 43, radius: 8, weight: 0.82 },
  shield: { reach: 27, radius: 14, weight: 1.24 },
};
export function meleeFor(weapon: Weapon | null) {
  if (!weapon) return { reach: 2, radius: 8, weight: 0.88 };
  return Object.hasOwn(melee, weapon) ? melee[weapon as keyof typeof melee] : null;
}
