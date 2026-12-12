import { arenaCenter, mainFloor, width } from "./arena";
import type { Position } from "./model";

export type Platform = { x: number; y: number; w: number; h: number };

function mirrored(x: number, y: number, w: number, h: number): Platform[] {
  return [{ x, y, w, h }, { x: width - x - w, y, w, h }];
}

function layout(name: string, color: string, bridge: Platform, wings: Platform[]) {
  const platforms = [mainFloor, ...wings, bridge];
  const racks = [
    ...[345, 740, arenaCenter, width - 740, width - 345].map(x => ({ x, y: mainFloor.y - 20 })),
    ...platforms.slice(1).map(platform => ({ x: platform.x + platform.w / 2, y: platform.y - 20 })),
  ];
  const crane: Position = { x: arenaCenter, y: bridge.y - 30 };
  return { name, color, platforms, racks, crane };
}

const layouts = {
  construction: layout("Công trường", "#ffc36a", { x: 1052, y: 405, w: 296, h: 22 }, [
    ...mirrored(570, 511, 300, 24),
    ...mirrored(970, 510, 190, 22),
    ...mirrored(758, 402, 190, 20),
    ...mirrored(235, 535, 240, 22),
    ...mirrored(410, 431, 185, 20),
  ]),
  scaffolding: layout("Giàn giáo", "#7ee6e0", { x: 1040, y: 408, w: 320, h: 20 }, [
    ...mirrored(320, 528, 260, 20),
    ...mirrored(635, 531, 245, 20),
    ...mirrored(830, 424, 182, 18),
    ...mirrored(600, 325, 196, 18),
    ...mirrored(890, 307, 165, 18),
    ...mirrored(947, 525, 176, 20),
  ]),
  loading: layout("Bãi hàng", "#f59eac", { x: 923, y: 520, w: 554, h: 31 }, [
    ...mirrored(252, 526, 260, 29),
    ...mirrored(532, 469, 334, 29),
    ...mirrored(678, 372, 220, 20),
    ...mirrored(940, 409, 165, 19),
  ]),
  overpass: layout("Cầu vượt", "#b6c98a", { x: 1010, y: 376, w: 380, h: 22 }, [
    ...mirrored(275, 558, 335, 25),
    ...mirrored(495, 465, 282, 22),
    ...mirrored(748, 489, 230, 21),
    ...mirrored(928, 505, 175, 22),
    ...mirrored(650, 370, 185, 20),
  ]),
};

export type ArenaId = keyof typeof layouts;
export const arenaIds = Object.keys(layouts) as ArenaId[];
export const getArena = (id: ArenaId) => layouts[id];
