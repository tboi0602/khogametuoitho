export const width = 2400;
export const height = 830;
export const arenaCenter = width / 2;
export const viewWidth = 1080;
export const viewHeight = 648;
export const fighterFootOffset = 27;
export const platformEdgeAllowance = 6;
export const mainFloor = { x: 170, y: 630, w: 2060, h: 36 };

export const weaponNames = {
  hammer: "Búa phản lực", magnet: "Súng nam châm", hook: "Móc xích",
  vortex: "Súng hố đen", glove: "Găng tay lò xo", portal: "Súng cổng không gian",
  chicken: "Gà cao su", gravity: "Súng trọng lực",
  frost: "Pháo băng", tesla: "Trượng Tesla", rocket: "Ống phóng pháo hoa", shield: "Khiên xung lực",
} as const;
export type Weapon = keyof typeof weaponNames;
export const weapons = Object.keys(weaponNames) as Weapon[];
