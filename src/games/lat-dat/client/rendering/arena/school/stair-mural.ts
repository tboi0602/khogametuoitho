import { stairs } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "./campus-mesh";

// Painted directly on the short return of the wall, next to the red stools.
export function stairMural(m: CampusMesh) {
  const art = m.surface("stair-mural", 648, 990, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 990);
    sky.addColorStop(0, "#f7c56e");
    sky.addColorStop(0.42, "#ffdc82");
    sky.addColorStop(0.81, "#77b5ca");
    sky.addColorStop(1, "#5699b0");
    c.fillStyle = sky;
    c.fillRect(0, 0, 648, 990);
    c.fillStyle = "#962d23";
    c.font = "bold 68px Arial";
    c.textAlign = "center";
    const title = "HÃY CỨU LẤY";
    [...title].forEach((ch, i) => {
      c.save();
      c.translate(324, 624);
      c.rotate((i - 5) * 0.093);
      c.fillText(ch, 0, -532);
      c.restore();
    });
    c.beginPath();
    c.arc(324, 445, 220, 0, 7);
    c.fillStyle = "#297fa5";
    c.fill();
    c.save();
    c.clip();
    for (const [x, y, r] of [
      [246, 308, 89],
      [145, 425, 66],
      [276, 497, 59],
      [348, 592, 40],
      [451, 375, 93],
      [468, 546, 58],
    ]) {
      c.fillStyle = "#80a34a";
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
    for (let j = 0; j < 39; j++) {
      c.fillStyle = "#c2e4d863";
      c.fillRect(70 + ((j * 97) % 470), 315 + ((j * 41) % 341), 46, 4);
    }
    c.restore();
    for (let i = 0; i < 6; i++) {
      const h = i % 2 ? 98 : 68,
        x = 221 + i * 38,
        y = 260 - h;
      c.fillStyle = i % 2 ? "#43454e" : "#9a5143";
      c.fillRect(x, y, 34, h);
      c.fillStyle = "#ffe6ae";
      for (let k = 0; k < 4; k++) c.fillRect(x + 6, y + 7 + k * 15, 21, 7);
    }
    for (const side of [-1, 1]) {
      c.save();
      c.translate(324, 0);
      c.scale(side, 1);
      for (let i = 0; i < 3; i++) {
        const x = 147 + i * 53,
          y = 291 + i * 69;
        c.fillStyle = "#854825";
        c.fillRect(x, y - 37, 11, 72);
        c.fillStyle = i === 1 ? "#367947" : "#6a9a30";
        c.beginPath();
        c.ellipse(x + 6, y - 63, 35, 63, -0.2, 0, 7);
        c.fill();
      }
      c.fillStyle = "#e9ac76";
      c.beginPath();
      c.moveTo(13, 771);
      c.lineTo(47, 651);
      c.quadraticCurveTo(189, 603, 253, 491);
      c.bezierCurveTo(295, 515, 224, 620, 201, 643);
      c.lineTo(290, 584);
      c.quadraticCurveTo(305, 668, 133, 784);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.font = "bold 58px Arial";
    c.fillStyle = "#a32929";
    c.strokeStyle = "#ffead4";
    c.lineWidth = 9;
    for (const [line, i] of ["TRÁI ĐẤT", "ĐỪNG XẢ RÁC"].entries()) {
      c.strokeText(i, 324, 842 + line * 84, 604);
      c.fillText(i, 324, 842 + line * 84, 604);
    }
  });
  m.face(art, stairs.left + 0.107, 1.49, 0.897, 1.855, 2.839, Math.PI / 2);
}
