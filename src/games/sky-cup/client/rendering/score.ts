import { skills } from "../../logic/shots";
import type { Match } from "../../logic/rules";
import { ink, teams } from "./arena/pitch";

export function scoreboard(
  c: CanvasRenderingContext2D,
  s: Match,
  names: string[],
  icons: HTMLImageElement[],
) {
  c.save();
  c.translate(480, 48);
  c.textAlign = "center";
  c.textBaseline = "middle";
  function panel(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, Math.min(10, h / 2));
    c.fill();
  }
  panel(-352, -31, 704, 66, ink);
  s.players.forEach((p, i) => {
    const icon = icons[p.skill],
      pos = i ? 318 : -318;
    if (icon.naturalWidth) {
      c.globalAlpha = p.cooldown ? 0.42 : 1;
      c.drawImage(icon, pos - 27, -25, 54, 54);
      c.globalAlpha = 1;
      if (p.cooldown) {
        c.fillStyle = "#fff";
        c.font = "900 26px Arial";
        c.fillText(String(Math.ceil(p.cooldown)), pos, 3);
      }
    }
    const x = i ? 101 : -281;
    panel(x, 12, 180, 9, "#344562");
    panel(x, 12, 180 * (1 - p.cooldown / s.settings.recharge), 9, teams[i]);
    c.font = "bold 20px Arial";
    c.fillStyle = "white";
    c.fillText(names[i], x + 90, -5, 173);
    if (p.charge) {
      panel(x, 36, 180, 31, ink);
      panel(x + 4, 59, (p.charge / 0.55) * 172, 5, "#ffdf72");
      c.fillStyle = "white";
      c.font = "bold 16px Arial";
      c.fillText(p.charge < 0.154 ? "SÚT THẲNG" : p.charge < 0.418 ? "VÒNG CUNG" : "SÚT BỔNG", x + 90, 48);
    } else if (s.delay && s.goal < 0 && s.winner < 0) {
      panel(x, 36, 180, 30, ink);
      c.font = "bold 17px Arial";
      c.fillStyle = skills[p.skill].color;
      c.fillText(skills[p.skill].name, x + 90, 51);
    }
    panel(i ? 51 : -92, -22, 41, 48, teams[i]);
    c.fillStyle = ink;
    c.font = "900 34px Arial";
    c.fillText(String(p.score), i ? 72 : -72, 4, 38);
  });
  const t = Math.ceil(s.time);
  c.fillStyle = "#ffdf72";
  c.font = "bold 24px monospace";
  c.fillText(t ? Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0") : "VÀNG", 0, 3);
  const label =
    s.winner >= 0
      ? names[s.winner] + " thắng!"
      : s.goal >= 0
        ? "VÀO!  " + names[s.goal]
        : s.delay
          ? String(Math.ceil(s.delay))
          : "";
  if (label) {
    c.font = "italic 900 52px Arial";
    c.lineWidth = 10;
    c.strokeStyle = ink;
    c.strokeText(label, 0, 172, 560);
    c.fillText(label, 0, 172, 560);
  }
  c.restore();
}
