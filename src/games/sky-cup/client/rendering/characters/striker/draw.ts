import { pose } from "./pose";
import { kickAngle } from "../../../../logic/shots";
import { type Striker } from "../../../../logic/physics";
import { ink, teams } from "../../arena/pitch";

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
  c.lineJoin = "round";
  c.lineCap = "round";
  const { run, step, bob, lean, wind, snap, air, land, breath, cheer } = pose(p, clock, focus, celebrate);
  function limb(x: number, y: number, u: number, v: number, size: number, color: string) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = ink;
    c.lineWidth = size + 5;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = size;
    c.stroke();
  }
  const angle = kickAngle(p);
  for (const dir of [-1, 1]) {
    const leg = dir > 0 ? 1 : 0;
    const x = dir * (8 + run * 22 + air * 9 + land * 4) + leg * (snap * 34 - wind * 36);
    const y =
      -7 -
      Math.max(0, dir * step) * 13 -
      air * (dir === 1 ? 16 : 7) -
      leg * (wind * 17 + snap * (8 + angle * 23));
    const kneeX = (x + dir * 6) / 2 + 4 + land * 7 + air * 9 + leg * (wind * 9 + snap * 5);
    const kneeY = Math.min(-14, (y - 32 + bob) / 2 - 3 - leg * wind * 5 - air * 4);
    limb(dir * 6, -34 + bob, kneeX, kneeY, 11, i ? "#ab5130" : "#e7905a");
    limb(kneeX, kneeY, x, y, 10, "#fff");
    c.save();
    c.translate(x, y);
    c.rotate(leg * (wind * 0.65 - snap * angle * 0.76) + step * dir * 0.26 - air * 0.22 * dir);
    if (boot.naturalWidth) c.drawImage(boot, -11, -8, 34, 15);
    c.restore();
  }
  c.translate(0, -3 + bob);
  c.translate(0, -30);
  c.rotate(lean);
  c.translate(0, 30);
  function arm(d: number) {
    const swing = d * run;
    const x = d * (23 + air * 8 + wind * 5 + snap * 5 + cheer * 13);
    const y = -37 + 12 * swing - air * 10 - cheer * 23 + breath;
    limb(d * 9, -47, x, y, 9, teams[i]);
    limb(
      x,
      y,
      x + 7 + d * (air * 5 + cheer * 5) + run * 7,
      y - 5 - 4 * swing - cheer * 12,
      9,
      i ? "#ab5130" : "#ffb777",
    );
  }
  arm(1);
  limb(-7, -29, 8, -29, 13, ink);
  limb(0, -50, 0, -36, 28, teams[i]);
  arm(-1);
  c.fillStyle = ink;
  c.font = "900 16px Arial";
  c.textAlign = "center";
  c.fillText(i ? "9" : "7", 2, -32);
  c.translate(0, -83 + breath * 0.45 + land * 2);
  c.rotate(-lean * 0.52 + 0.04 * run + 0.018 * breath + (0.045 * air * p.vy) / 760);
  if (head.naturalWidth) c.drawImage(head, -40, -43, 80, 87);
  c.restore();
}
