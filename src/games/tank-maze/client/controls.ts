import type { Tank, TankInput, Vec2 } from "../logic/types";

// A chord only emits pointerup once both buttons are released.
export function updateMouseButtons(keys: Set<string>, buttons: number) {
  const before = (keys.has("Mouse0") ? 1 : 0) | (keys.has("Mouse2") ? 2 : 0);
  if (before === (buttons & 3)) return false;
  if (buttons & 1) keys.add("Mouse0"); else keys.delete("Mouse0");
  if (buttons & 2) keys.add("Mouse2"); else keys.delete("Mouse2");
  return true;
}

export type ControlScheme = "wasd" | "arrows" | "mouse";
export const CONTROL_SCHEMES: Record<ControlScheme, { label: string; move: string; fire: string; skill: string }> = {
  wasd: { label: "WASD", move: "W A S D", fire: "Space", skill: "Shift" },
  arrows: { label: "Mũi tên", move: "↑ ↓ ← →", fire: "Enter", skill: "M" },
  mouse: { label: "Chuột", move: "Xe chạy theo con trỏ", fire: "Click", skill: "Chuột phải" },
};
export const CONTROL_KINDS = Object.keys(CONTROL_SCHEMES) as ControlScheme[];
export type KeyboardScheme = Exclude<ControlScheme, "mouse">;
export const KEY_ACTIONS = {
  forward: "Tiến", backward: "Lùi", turnLeft: "Xoay trái", turnRight: "Xoay phải", fire: "Bắn", skill: "Kỹ năng",
};
export type KeyAction = keyof typeof KEY_ACTIONS;
export const KEYBOARD_ACTIONS = Object.keys(KEY_ACTIONS) as KeyAction[];
export type KeyBindings = Record<KeyboardScheme, Record<KeyAction, string>>;
export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  wasd: { forward: "KeyW", backward: "KeyS", turnLeft: "KeyA", turnRight: "KeyD", fire: "Space", skill: "ShiftLeft" },
  arrows: { forward: "ArrowUp", backward: "ArrowDown", turnLeft: "ArrowLeft", turnRight: "ArrowRight", fire: "Enter", skill: "KeyM" },
};
const BINDABLE = /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(?:Up|Down|Left|Right)|Space|Enter|Shift(?:Left|Right)|Comma|Period|Slash|Semicolon|Quote|Bracket(?:Left|Right)|Minus|Equal)$/;

export function keyLabel(code: string) {
  const names: Record<string, string> = {
    ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", ShiftLeft: "Shift trái", ShiftRight: "Shift phải",
    Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=",
  };
  return names[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");
}

export function changeKeyBinding(bindings: KeyBindings, scheme: KeyboardScheme, action: KeyAction, code: string) {
  if (!BINDABLE.test(code)) return { error: "Phím này không thể gán." } as const;
  if (bindings[scheme][action] === code) return { bindings } as const;
  if (Object.values(bindings).some((profile) => Object.values(profile).includes(code))) {
    return { error: `Phím ${keyLabel(code)} đã được dùng. Hãy chọn phím khác.` } as const;
  }
  return { bindings: { ...bindings, [scheme]: { ...bindings[scheme], [action]: code } } } as const;
}

export function parseKeyBindings(value: unknown): KeyBindings {
  if (!value || typeof value !== "object") return DEFAULT_KEY_BINDINGS;
  const raw = value as Partial<Record<KeyboardScheme, Partial<Record<KeyAction, unknown>>>>;
  const bindings: KeyBindings = { wasd: { ...DEFAULT_KEY_BINDINGS.wasd }, arrows: { ...DEFAULT_KEY_BINDINGS.arrows } };
  for (const scheme of ["wasd", "arrows"] as const) for (const action of KEYBOARD_ACTIONS) {
    const code = raw[scheme]?.[action];
    if (typeof code === "string" && BINDABLE.test(code)) bindings[scheme][action] = code;
  }
  const codes = Object.values(bindings).flatMap((profile) => Object.values(profile));
  return new Set(codes).size === codes.length ? bindings : DEFAULT_KEY_BINDINGS;
}

export function controlHelpFor(scheme: ControlScheme, bindings: KeyBindings) {
  if (scheme === "mouse") return CONTROL_SCHEMES.mouse;
  const { forward, backward, turnLeft, turnRight, fire, skill } = bindings[scheme];
  return { move: [forward, backward, turnLeft, turnRight].map(keyLabel).join(" "), fire: keyLabel(fire), skill: keyLabel(skill) };
}

export function keyboardInput(keys: Set<string>, scheme: KeyboardScheme, seq: number, bindings = DEFAULT_KEY_BINDINGS): TankInput {
  const { forward, backward, turnLeft, turnRight, fire, skill } = bindings[scheme];
  return { seq, forward: keys.has(forward), backward: keys.has(backward), turnLeft: keys.has(turnLeft), turnRight: keys.has(turnRight), fire: keys.has(fire), skill: keys.has(skill) };
}
export function mouseInput(tank: Tank, target: Vec2 | null, fire: boolean, seq: number, skill = false): TankInput {
  const targetAngle = target ? Math.atan2(target.y - tank.y, target.x - tank.x) : tank.angle;
  const delta = Math.atan2(Math.sin(targetAngle - tank.angle), Math.cos(targetAngle - tank.angle));
  const distant = Boolean(target && Math.hypot(target.x - tank.x, target.y - tank.y) > 12);
  return { seq, aimAngle: targetAngle, forward: distant && Math.abs(delta) < .6, backward: false, turnLeft: distant && delta < -.04, turnRight: distant && delta > .04, fire, skill };
}
export function schemeInput(scheme: ControlScheme, keys: Set<string>, tank: Tank | undefined, mouse: Vec2 | null, seq: number, bindings = DEFAULT_KEY_BINDINGS): TankInput {
  if (scheme !== "mouse") return keyboardInput(keys, scheme, seq, bindings);
  return tank ? mouseInput(tank, mouse, keys.has("Mouse0"), seq, keys.has("Mouse2")) : { seq, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false, skill: false };
}
