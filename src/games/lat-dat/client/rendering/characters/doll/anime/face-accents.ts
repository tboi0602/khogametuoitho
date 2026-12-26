import type { AnimeStyle } from "../../../../../logic/look";

// Coordinates follow the existing 512 x 384 face decal, independent of mood.
export function faceAccents(c: CanvasRenderingContext2D, style: AnimeStyle) {
  c.save();
  c.lineWidth = 6;
  c.lineCap = "round";
  c.strokeStyle = "#71382b";
  c.beginPath();
  if (style === "naruto") {
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        c.moveTo(256 + s * (117 - i * 8), 242 + i * 24);
        c.lineTo(256 + s * 222, 218 + i * 42);
      }
  } else if (style === "luffy") {
    c.moveTo(341, 248);
    c.quadraticCurveTo(388, 272, 431, 243);
    for (const x of [368, 403]) {
      c.moveTo(x - 3, 245);
      c.lineTo(x + 3, 268);
    }
  } else if (style === "zoro") {
    // Iconic vertical blade scar slashing across Zoro's closed left eye (viewer's right side, x = 356).
    c.strokeStyle = "#8a3d2b";
    c.lineWidth = 7;
    c.moveTo(364, 96);
    c.quadraticCurveTo(356, 184, 349, 266);
    // Subtle cross-scar nick marks along the blade slash.
    c.moveTo(345, 140);
    c.lineTo(368, 144);
    c.moveTo(342, 226);
    c.lineTo(364, 229);
  } else if (style === "sanji") {
    c.strokeStyle = "#46331b";
    c.arc(123, 121, 14, 0, Math.PI * 1.9);
  }
  c.stroke();
  c.restore();
}
