import type { Match } from "../../../logic/rules";
import { skills, focusTime } from "../../../logic/shots";
export function camera(c: CanvasRenderingContext2D, s: Match) {
  const p = s.players[s.caster];
  const amount = s.focus ? Math.min(1, (focusTime - s.focus) * 6) : Math.max(0, (s.flash - 0.22) / 0.16);
  const zoom = 1 + 0.55 * amount;
  c.translate(
    -Math.min(960 * (zoom - 1), Math.max(0, p.x * zoom - 480)),
    -Math.min(540 * (zoom - 1), Math.max(0, (p.y - 60) * zoom - 270)),
  );
  c.scale(zoom, zoom);
}
export function aura(
  c: CanvasRenderingContext2D,
  s: Match,
  sheet: HTMLImageElement,
  icons: HTMLImageElement[],
) {
  if (!s.focus && !s.flash) return;
  const p = s.players[s.caster],
    index = s.focus ? p.skill : (p.skill + 2) % 3;
  const x = s.focus ? p.x : s.originX,
    y = s.focus ? p.y - 57 : s.originY;
  const t = 1 - s.focus / focusTime;
  if (s.focus) {
    const shade = c.createRadialGradient(x, y, 36, x, y, 212);
    shade.addColorStop(0, "#00102500");
    shade.addColorStop(1, "#04112cc0");
    c.fillStyle = shade;
    c.fillRect(0, 0, 960, 540);
    c.save();
    c.translate(x, y);
    c.strokeStyle = skills[index].color;
    c.lineWidth = 2.5;
    for (let i = 0; i < 18; i++) {
      c.rotate(Math.PI / 9);
      const r = 68 + ((i * 31 + 180 * (1 - t)) % 87);
      c.globalAlpha = (155 - r) / 105;
      c.beginPath();
      c.moveTo(r, 0);
      c.lineTo(r + 28, 0);
      c.stroke();
    }
    c.restore();
    const icon = icons[index];
    const badgeY = Math.max(85, y - 120);
    if (icon.naturalWidth) c.drawImage(icon, x - 26, badgeY - 26, 52, 52);
    c.textAlign = "center";
    c.font = "italic 900 18px Arial";
    c.lineWidth = 5;
    c.strokeStyle = "#0b1735";
    c.fillStyle = "#fff";
    const title = skills[index].name.toUpperCase();
    c.strokeText(title, x, badgeY + 37);
    c.fillText(title, x, badgeY + 37);
  }
  if (sheet.naturalWidth) {
    const frame = s.focus ? Math.floor(t * 6) : 6 + Math.min(17, Math.floor(18 * (1 - s.flash / 0.38)));
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = s.focus ? 0.8 : Math.min(1, s.flash * 5);
    c.drawImage(
      sheet,
      (frame % 8) * 208,
      (index * 3 + Math.floor(frame / 8)) * 150,
      208,
      150,
      x - 166,
      y - 154,
      332,
      240,
    );
    c.restore();
  }
}
export function trail(c: CanvasRenderingContext2D, b: Match["ball"]) {
  const skill = skills[b.element];
  if (!skill) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.fillStyle = skill.color;
  c.strokeStyle = skill.color;
  c.lineWidth = 3;
  c.shadowBlur = 11;
  c.shadowColor = skill.color;
  for (let i = 1; i <= 14; i++) {
    const d = i * 10,
      w = 20 - i,
      offset = Math.sin(b.angle * 4 + i * 13) * w;
    c.globalAlpha = (15 - i) / 15;
    c.beginPath();
    if (b.element === 0) {
      c.arc(-d, offset * 0.53, w * 0.72, 0, 7);
      c.fill();
    } else if (b.element === 1) {
      c.moveTo(-d, offset - w);
      c.lineTo(-d + w * 0.5, offset);
      c.lineTo(-d, offset + w);
      c.lineTo(-d - w, offset);
      c.fill();
    } else {
      c.moveTo(-d + 10, Math.sin(b.angle * 4 + (i - 1) * 13) * (w + 1));
      c.lineTo(-d, offset);
      c.stroke();
    }
  }
  c.restore();
}
