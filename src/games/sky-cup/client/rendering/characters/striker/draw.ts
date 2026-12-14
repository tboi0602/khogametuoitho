import { pose } from "./pose";
import { kickAngle } from "../../../../logic/shots";
import { type Striker } from "../../../../logic/physics";
import { teams } from "../../arena/pitch";

export function drawStriker(
  c: CanvasRenderingContext2D,
  p: Striker,
  i: number,
  head: HTMLImageElement,
  boot: HTMLImageElement,
  focus: number,
  clock: number,
  celebrate: boolean,
) {
  c.save();
  c.translate(p.x, p.y);
  c.scale(p.side, 1);
  const { run, step, bob, lean, wind, snap, air, land } = pose(p, clock, focus, celebrate);
  c.save();
  c.translate(-5 * snap, -77 + bob);
  c.rotate(lean);
  c.scale(1 + land * 0.05, 1 - land * 0.08);
  if (head.naturalWidth) c.drawImage(head, -44, -48, 88, 96);
  c.restore();

  const angle = p.hit
    ? Math.atan2(Math.max(0, p.contactHeight - 18), Math.max(45, p.contactX))
    : kickAngle(p);
  const reach = p.hit ? Math.max(24, p.contactX - 43 * Math.cos(angle)) : 70;
  const lift = p.hit ? Math.max(0, p.contactHeight - 18 - 43 * Math.sin(angle)) : 42 * Math.sin(angle);
  const x = 3 + run * 9 - wind * 26 + snap * reach;
  const y = -18 - Math.abs(step) * 8 - air * 6 - wind * 8 - snap * lift;
  if (snap > 0.08) {
    c.save();
    c.globalAlpha *= snap * 0.85;
    c.lineCap = "round";
    for (const offset of [0, 8, 16]) {
      c.strokeStyle = offset === 8 ? "#fff" : teams[i];
      c.lineWidth = offset === 8 ? 4 : 6;
      c.beginPath();
      c.moveTo(-24 + offset, -24 + offset);
      c.quadraticCurveTo(x * 0.66, -18 + offset, x, y - 8 + offset);
      c.stroke();
    }
    c.restore();
  }
  c.translate(x, y);
  c.rotate(0.19 * run + 0.48 * wind - angle * snap - air * 0.17);
  c.scale(1 + snap * 0.16 + land * 0.1, 1 - land * 0.14);
  if (boot.naturalWidth) c.drawImage(boot, -39, -17, 78, 34);
  c.restore();
}
