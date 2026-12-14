import { edge } from "../../../logic/pitch";
import { bar, floor, ledge, line, width } from "../../../logic/physics";
export const teams = ["#11e5db", "#ff5156"],
  ink = "#101c37";
export function pitch(c: CanvasRenderingContext2D, bg: HTMLImageElement) {
  c.save();
  c.fillStyle = "#68b6ed";
  c.fillRect(0, 0, width, 540);
  if (bg.naturalWidth) c.drawImage(bg, 0, 0, width, 397);
  c.fillStyle = "#ab4928";
  c.fillRect(0, 387, width, 19);
  for (let y = 388; y < 402; y += 6) {
    c.fillStyle = "#ee995a";
    c.fillRect(0, y, width, 1);
  }
  const grass = c.createLinearGradient(0, 403, 0, 515);
  grass.addColorStop(0, "#d7f346");
  grass.addColorStop(0.27, "#a0dc32");
  grass.addColorStop(1, "#58b62f");
  c.fillStyle = grass;
  c.fillRect(0, 403, width, 110);
  c.fillStyle = "#40953135";
  for (let i = -6; i <= 6; i += 2) {
    const x = 480 + i * 77;
    c.beginPath();
    c.moveTo(x, 403);
    c.lineTo(x + 77, 403);
    c.lineTo(x + 77 + (i + 1) * 12, 513);
    c.lineTo(x + i * 12, 513);
    c.fill();
  }
  c.strokeStyle = "#ffffdc";
  c.lineWidth = 3;
  c.beginPath();
  c.rect(30, 410, 900, 86);
  c.moveTo(480, 410);
  c.lineTo(480, 496);
  c.stroke();
  c.beginPath();
  c.ellipse(480, 453, 98, 34, 0, 0, 7);
  c.stroke();
  c.fillStyle = "#fff";
  c.beginPath();
  c.ellipse(480, 453, 6, 3, 0, 0, 7);
  c.fill();
  c.fillStyle = "#774225";
  c.fillRect(0, 514, width, 26);
  c.fillStyle = "#ac6634";
  c.fillRect(0, 518, width, 9);
  c.fillStyle = "#ccf354";
  c.fillRect(0, 505, width, 8);
  c.fillStyle = "#488d1a";
  c.fillRect(0, 513, width, 5);
  for (const i of [0, 1]) {
    c.save();
    if (i) {
      c.translate(width, 0);
      c.scale(-1, 1);
    }
    c.beginPath();
    c.moveTo(15, 421);
    c.lineTo(208, 421);
    c.lineTo(178, 486);
    c.lineTo(14, 486);
    c.stroke();
    c.fillStyle = "#19363942";
    c.beginPath();
    c.moveTo(0, floor);
    c.lineTo(line + 50, floor);
    c.lineTo(line + 18, floor + 11);
    c.lineTo(0, floor + 11);
    c.fill();
    c.fillStyle = "#588a19";
    c.fillRect(0, ledge, edge, floor - ledge);
    for (let j = 0; j < 5; j++) {
      c.fillStyle = j % 2 ? "#70a721" : "#80b928";
      c.fillRect(0, ledge + 12 + j * 18, edge - 6, 18);
    }
    c.fillStyle = "#386a18";
    c.fillRect(0, floor - 5, edge, 5);
    c.fillStyle = "#cbef42";
    c.fillRect(0, ledge - 3, edge, 13);
    c.fillStyle = "#f4ff95";
    c.fillRect(0, ledge - 3, edge, 4);
    c.fillStyle = "#10345cb0";
    c.fillRect(0, bar, line, ledge - bar);
    c.beginPath();
    c.moveTo(0, bar);
    c.lineTo(line, bar);
    c.lineJoin = "round";
    c.lineWidth = 17;
    c.strokeStyle = ink;
    c.stroke();
    c.lineWidth = 11;
    c.strokeStyle = "white";
    c.stroke();
    // The upright behind the opening is recessed so the ball can cross the front.
    c.fillStyle = "#dcedfa";
    c.fillRect(5, bar, 8, ledge - bar);
    c.fillStyle = teams[i];
    c.fillRect(0, bar + 12, line, 7);
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(line, bar, 6, 0, 7);
    c.fill();
    c.restore();
  }
  c.restore();
}

export function goalPosts(c: CanvasRenderingContext2D) {
  for (const mirror of [false, true]) {
    c.save();
    if (mirror) {
      c.translate(width, 0);
      c.scale(-1, 1);
    }
    c.fillStyle = "#9cedff20";
    c.fillRect(0, bar, line, ledge - bar);
    c.strokeStyle = "#ffffff83";
    c.lineWidth = 1;
    c.beginPath();
    for (let x = 0; x < line; x += 14) {
      c.moveTo(x, bar);
      c.lineTo(x, ledge);
    }
    for (let y = bar; y < ledge; y += 14) {
      c.moveTo(0, y);
      c.lineTo(line, y);
    }
    c.stroke();
    c.fillStyle = "#122c4699";
    c.fillRect(line - 6, bar, 12, ledge - bar);
    c.fillStyle = "#fff";
    c.fillRect(line - 4, bar, 8, ledge - bar);
    c.fillStyle = "#a4bccf";
    c.fillRect(line + 1, bar, 3, ledge - bar);
    c.restore();
  }
}
