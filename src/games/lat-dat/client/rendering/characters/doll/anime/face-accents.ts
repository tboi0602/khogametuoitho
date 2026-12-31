import type { AnimeStyle } from "../../../../../logic/look";

// Coordinates follow the updated 512 x 384 chibi face decal (EYE_DX = 90, EYE_Y = 196).
export function faceAccents(c: CanvasRenderingContext2D, style: AnimeStyle) {
  c.save();
  c.lineWidth = 5;
  c.lineCap = "round";
  c.strokeStyle = "#7a3e30";
  c.beginPath();
  if (style === "naruto") {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        c.moveTo(256 + s * (112 - i * 7), 236 + i * 20);
        c.lineTo(256 + s * 208, 218 + i * 34);
      }
    }
  } else if (style === "luffy") {
    c.moveTo(328, 246);
    c.quadraticCurveTo(370, 266, 408, 242);
    for (const x of [352, 382]) {
      c.moveTo(x - 2.5, 244);
      c.lineTo(x + 2.5, 262);
    }
  } else if (style === "zoro") {
    // Iconic vertical blade scar slashing across Zoro's closed left eye (viewer's right side, x = 360).
    c.strokeStyle = "#8a3d2b";
    c.lineWidth = 6.2;
    c.moveTo(366, 108);
    c.quadraticCurveTo(360, 194, 354, 272);
    c.moveTo(348, 148);
    c.lineTo(371, 152);
    c.moveTo(346, 232);
    c.lineTo(368, 236);
  } else if (style === "sanji") {
    c.strokeStyle = "#4d381e";
    c.lineWidth = 5;
    c.arc(122, 114, 13, 0, Math.PI * 1.9);
  }
  c.stroke();
  c.restore();
}
