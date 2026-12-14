import type { Striker } from "../../../../logic/physics";
import { surface } from "../../../../logic/pitch";
import { swingTime } from "../../../../logic/shots";

const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
export function pose(p: Striker, clock: number, focus: number, celebrate: boolean) {
  const speed = Math.min(1, Math.abs(p.vx) / 350);
  const air = ease((surface(p.x) - p.y) / 42);
  const run = Math.sin(p.x / 16) * speed * (1 - air);
  const breath = Math.sin(clock * 4.7 + p.side) * 1.65 * (1 - speed);
  const step = Math.cos(p.x / 16) * speed * (1 - air);
  const land = Math.sin((Math.PI * p.landing) / 0.16);
  const phase = p.swing ? 1 - p.swing / swingTime : 0;
  const ready = p.charge ? ease(p.charge / 0.15) : ease(phase / 0.2) * (1 - ease((phase - 0.2) / 0.17));
  const wind = focus ? ease(focus * 2.5) : ready;
  const snap = focus ? 0 : ease((phase - 0.18) / 0.21) * (1 - ease((phase - 0.49) / 0.51));
  const cheer = celebrate ? 1 : 0;
  const bob =
    breath - 4 * Math.abs(step) + land * 8 - 3 * air + wind * 3 - 4 * cheer * Math.abs(Math.sin(clock * 7));
  const lean = (0.14 * p.vx * p.side) / 350 + 0.095 * wind - 0.19 * snap + 0.05 * air;
  return { run, step, bob, lean, wind, snap, air, land, breath, cheer };
}
