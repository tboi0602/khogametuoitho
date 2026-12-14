export const colors = [
  "#fff9e9",
  "#ffdf96",
  "#45b8a5",
  "#23796e",
  "#234652",
  "#cf804e",
  "#935235",
  "#ff6554",
  "#fcb53b",
  "#79bcd5",
  "#4975a6",
  "#f792ab",
  "#95c96b",
  "#dab180",
  "#754432",
  "#fff1be",
  "#33675a",
  "#1f3141",
  "#af7bb0",
  "#e5c79c",
];

export const side = 384,
  rows = 384,
  area = side * rows;
// RGB base, then strokes with pose, radius, RGB and packed XYZ samples.
// Leave room for the view and transport envelope within the 16 KiB queue.
export const maxSkin = 11200;
// Bare material and a deliberate white fill have different lighting.
export const blank = "------";
export const hex = (rgb: number) => rgb.toString(16).padStart(6, "0");
export function uniform(index: number) {
  return colors[index].slice(1);
}
export function validSkin(s: unknown): s is string {
  if (typeof s !== "string" || s.length > maxSkin) return false;
  const [base, ...lines] = s.split(".");
  return (
    (base === blank || /^[0-9a-f]{6}$/.test(base)) &&
    lines.every(
      (line) =>
        /^[0-9a-g][0-9a-f]{8}[a-zA-Z0-9_-]+$/.test(line) &&
        (line.length - 9) % 6 === 0 &&
        parseInt(line.slice(1, 3), 16) > 0 &&
        parseInt(line.slice(1, 3), 16) <= 80,
    )
  );
}
const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export type Sample = { x: number; y: number; z: number };
function pack(v: number) {
  const n = Math.max(0, Math.min(4095, Math.round(v * 3000 + 2048)));
  return alphabet[n >> 6] + alphabet[n & 63];
}
export function encode(p: Sample) {
  return pack(p.x) + pack(p.y - 0.5) + pack(p.z);
}
export function decode(s: string, i: number): Sample {
  const read = (k: number) =>
    (64 * alphabet.indexOf(s[k]) + alphabet.indexOf(s[k + 1]) - 2048) / 3000;
  return { x: read(i), y: read(i + 2) + 0.5, z: read(i + 4) };
}
