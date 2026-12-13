import { trail } from "./special";
import { skills } from "../../../logic/shots";
import type { Match } from "../../../logic/rules";
import { ink } from "../arena/pitch";

export function drawBall(c: CanvasRenderingContext2D, b: Match["ball"]) {
  c.save();
  c.translate(b.x, b.y);
  if (b.element >= 0 || Math.abs(b.vx) > 500) {
    c.rotate(Math.atan2(b.vy, b.vx));
    const g = c.createLinearGradient(-130, 0, 0, 0);
    g.addColorStop(0, "#ff690000");
    g.addColorStop(1, skills[b.element]?.color ?? "#ffffff99");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -17);
    c.lineTo(-130, -6);
    c.lineTo(-65, 2);
    c.lineTo(-122, 15);
    c.lineTo(0, 17);
    c.fill();
    if (b.element >= 0) {
      trail(c, b);
      c.shadowBlur = 23;
      c.shadowColor = skills[b.element].color;
    }
  }
  c.rotate(b.angle);
  c.beginPath();
  c.arc(0, 0, 18, 0, Math.PI * 2);
  c.fillStyle = "#fff";
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.stroke();
  c.clip();
  c.fillStyle = ink;
  for (let i = 0; i < 5; i++) {
    c.rotate((Math.PI * 2) / 5);
    c.beginPath();
    c.arc(19, 0, 6, 0, 7);
    c.fill();
    c.fillRect(0, -0.65, 16, 1.3);
  }
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    c.lineTo(7, 0);
    c.rotate((Math.PI * 2) / 5);
  }
  c.fill();
  c.restore();
}
