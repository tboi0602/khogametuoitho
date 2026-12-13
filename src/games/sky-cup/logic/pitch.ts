export const floor = 470,
  ledge = 362,
  bar = 202,
  line = 92,
  edge = 122,
  width = 960,
  radius = 18;
export function surface(x: number) {
  return x <= edge || x >= width - edge ? ledge : floor;
}
export function clampPlayer(x: number, y: number) {
  const limit = y > ledge ? edge + 14 : 45;
  return Math.max(limit, Math.min(width - limit, x));
}
