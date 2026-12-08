import type { Tank, TankInput, Vec2 } from "../logic/types";

export type ControlScheme = "wasd" | "arrows" | "mouse";
export const CONTROL_SCHEMES: Record<ControlScheme, { label: string; move: string; fire: string; skill: string }> = {
  wasd: { label: "WASD", move: "W A S D", fire: "Space", skill: "Shift" },
  arrows: { label: "Mũi tên", move: "↑ ↓ ← →", fire: "Enter", skill: "M" },
  mouse: { label: "Chuột", move: "Xe chạy theo con trỏ", fire: "Click", skill: "Chuột phải" },
};
export const CONTROL_KINDS = Object.keys(CONTROL_SCHEMES) as ControlScheme[];
const KEYS = { wasd: ["KeyW", "KeyS", "KeyA", "KeyD", "Space", "ShiftLeft"], arrows: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "KeyM"] };
export const CONTROL_KEYS = [...KEYS.wasd, ...KEYS.arrows];

export function keyboardInput(keys: Set<string>, scheme: "wasd" | "arrows", seq: number): TankInput {
  const [forward, backward, left, right, fireKey, skillKey] = KEYS[scheme];
  return { seq, forward: keys.has(forward), backward: keys.has(backward), turnLeft: keys.has(left), turnRight: keys.has(right), fire: keys.has(fireKey), skill: keys.has(skillKey) };
}
export function mouseInput(tank: Tank, target: Vec2 | null, fire: boolean, seq: number, skill = false): TankInput {
  const targetAngle = target ? Math.atan2(target.y - tank.y, target.x - tank.x) : tank.angle;
  const delta = Math.atan2(Math.sin(targetAngle - tank.angle), Math.cos(targetAngle - tank.angle));
  const distant = Boolean(target && Math.hypot(target.x - tank.x, target.y - tank.y) > 12);
  return { seq, aimAngle: targetAngle, forward: distant && Math.abs(delta) < .6, backward: false, turnLeft: distant && delta < -.04, turnRight: distant && delta > .04, fire, skill };
}
export function schemeInput(scheme: ControlScheme, keys: Set<string>, tank: Tank | undefined, mouse: Vec2 | null, seq: number): TankInput {
  if (scheme !== "mouse") return keyboardInput(keys, scheme, seq);
  return tank ? mouseInput(tank, mouse, keys.has("Mouse0"), seq, keys.has("Mouse2")) : { seq, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false, skill: false };
}
