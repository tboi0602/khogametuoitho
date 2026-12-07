export const KINDS = ["I", "J", "L", "O", "S", "T", "Z"] as const;
export type Kind = typeof KINDS[number];
export type Cell = readonly [number, number];
const SPAWN: Record<Kind, readonly Cell[]> = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]],
  J: [[0, 0], [0, 1], [1, 1], [2, 1]],
  L: [[2, 0], [0, 1], [1, 1], [2, 1]],
  O: [[1, 0], [2, 0], [1, 1], [2, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  T: [[1, 0], [0, 1], [1, 1], [2, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
};
export function cells(kind: Kind, rotation = 0): Cell[] {
  let result = SPAWN[kind].map(([x, y]): Cell => [x, y]);
  if (kind === "O") return result;
  const size = kind === "I" ? 4 : 3;
  for (let i = 0; i < rotation; i++) result = result.map(([x, y]) => [size - 1 - y, x]);
  return result;
}
// SRS offsets are authored with positive Y upward, then converted for the board.
const NORMAL: Record<string, Cell[]> = {
  "0>1": [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
  "1>0": [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  "1>2": [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  "2>1": [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
  "2>3": [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
  "3>2": [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
  "3>0": [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
  "0>3": [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
};
// SRS+ I kicks (including test order), not Guideline/Arika I kicks.
// Reference: https://harddrop.com/wiki/SRS#SRS.2B
const I_KICKS: Record<string, Cell[]> = {
  "0>1": [[0,0],[1,0],[-2,0],[-2,-1],[1,2]],
  "1>0": [[0,0],[-1,0],[2,0],[-1,-2],[2,1]],
  "1>2": [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
  "2>1": [[0,0],[-2,0],[1,0],[-2,1],[1,-2]],
  "2>3": [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
  "3>2": [[0,0],[1,0],[-2,0],[1,2],[-2,-1]],
  "3>0": [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
  "0>3": [[0,0],[-1,0],[2,0],[2,-1],[-1,2]],
};
// Positive Y is upward here too. T/J/L use all six tests; I/S/Z
// use only the first two. A direct 180 is NOT two quarter turns.
// https://harddrop.com/wiki/Rotation_System_in_TETR.IO
const HALF_TURN: Record<number, Cell[]> = {
  0: [[0,0],[0,1],[1,1],[-1,1],[1,0],[-1,0]],
  1: [[0,0],[1,0],[1,2],[1,1],[0,2],[0,1]],
  2: [[0,0],[0,-1],[-1,-1],[1,-1],[-1,0],[1,0]],
  3: [[0,0],[-1,0],[-1,2],[-1,1],[0,2],[0,1]],
};
export function kicks(kind: Kind, from: number, to: number): Cell[] {
  if (kind === "O") return [[0,0]];
  if ((to - from + 4) % 4 === 2) {
    const tests = HALF_TURN[from];
    return (kind === "T" || kind === "J" || kind === "L" ? tests : tests.slice(0,2)).map(([x,y])=>[x,y === 0 ? 0 : -y]);
  }
  return ((kind === "I" ? I_KICKS : NORMAL)[`${from}>${to}`] ?? [[0,0]]).map(([x,y]) => [x,y === 0 ? 0 : -y]);
}
