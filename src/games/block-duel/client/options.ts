import type { Action, Drill } from "../logic/engine";
export type InputAction = Exclude<Action, "start" | "pause" | "restart" | "sonic">;
export type SoftDropFactor = number | "infinity";
export type Options = {
  mode: "practice" | "sprint";
  drill: Drill;
  das: number;
  arr: number;
  sdf: SoftDropFactor;
  keys: Record<InputAction, string>;
};
export const DEFAULT_OPTIONS: Options = {
  mode: "practice", drill: "none", das: 150, arr: 35, sdf: "infinity",
  keys: { left: "ArrowLeft", right: "ArrowRight", down: "ArrowDown", drop: "Space", cw: "ArrowUp", ccw: "KeyZ", rotate180: "KeyA", hold: "KeyC" },
};
export const INPUT_LABELS: Record<InputAction, string> = {
  left: "Sang trái", right: "Sang phải", down: "Xuống mềm", drop: "Thả chốt", cw: "Xoay phải", ccw: "Xoay trái", rotate180: "Xoay 180°", hold: "Giữ khối",
};
export function keyLabel(key: string) {
  return ({ ArrowLeft: "←", ArrowRight: "→", ArrowDown: "↓", ArrowUp: "↑", Space: "Space" } as Record<string, string>)[key] ?? key.replace(/^(Key|Digit)/, "");
}
export const OPTIONS_STORAGE = "kgt-block-duel-options";
export function parseOptions(raw: unknown): Options | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<Options>;
  if (!["practice", "sprint"].includes(value.mode ?? "") || !Number.isFinite(value.das) || !Number.isFinite(value.arr) || !value.keys || typeof value.keys !== "object") return null;
  if (value.das! < 0 || value.das! > 250 || value.arr! < 0 || value.arr! > 80) return null;
  const sdf = value.sdf ?? "infinity";
  if (sdf !== "infinity" && (!Number.isFinite(sdf) || sdf < 1 || sdf > 60)) return null;
  const drill = value.drill ?? "none";
  if (!["none", "t-double", "l-double", "j-double", "z-double"].includes(drill)) return null;
  const keys = { ...value.keys };
  // Migrate existing saved bindings without stealing a user's chosen key.
  if (!keys.rotate180) keys.rotate180 = ["KeyA", "ShiftLeft", "KeyX", "KeyV"].find(key => !Object.values(keys).includes(key))!;
  const actions = Object.keys(DEFAULT_OPTIONS.keys) as InputAction[];
  const bindings = actions.map(action => keys[action]);
  const reserved = ["Enter", "Escape", "Tab", "MetaLeft", "MetaRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight"];
  if (bindings.some(key => typeof key !== "string" || !/^[A-Za-z][A-Za-z0-9]{0,30}$/.test(key) || reserved.includes(key)) || new Set(bindings).size !== actions.length) return null;
  return { mode: value.mode!, drill, das: value.das!, arr: value.arr!, sdf, keys: Object.fromEntries(actions.map(action => [action, keys[action]])) as Options["keys"] };
}
