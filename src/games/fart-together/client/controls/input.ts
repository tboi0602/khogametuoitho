import type { PlayerInput } from "../../logic/types";

export type ControlScheme = "wasd" | "arrows" | "ijkl" | "vgbn";

export const CONTROL_SCHEMES: Record<
  ControlScheme,
  {
    label: string;
    moveKeys: string;
    fartKey: string;
    slapKey: string;
    left: readonly string[];
    right: readonly string[];
    fart: readonly string[];
    slap: readonly string[];
  }
> = {
  wasd: {
    label: "A / D · Space",
    moveKeys: "A / D",
    fartKey: "Space / W",
    slapKey: "F",
    left: ["KeyA"],
    right: ["KeyD"],
    fart: ["Space", "KeyW"],
    slap: ["KeyF"],
  },
  arrows: {
    label: "← / → · ↑ / Enter",
    moveKeys: "← / →",
    fartKey: "↑ / Enter",
    slapKey: "/",
    left: ["ArrowLeft"],
    right: ["ArrowRight"],
    fart: ["ArrowUp", "Enter", "ShiftRight"],
    slap: ["Slash", "ArrowDown"],
  },
  ijkl: {
    label: "J / L · I",
    moveKeys: "J / L",
    fartKey: "I",
    slapKey: "U",
    left: ["KeyJ"],
    right: ["KeyL"],
    fart: ["KeyI"],
    slap: ["KeyU"],
  },
  vgbn: {
    label: "V / N · G",
    moveKeys: "V / N",
    fartKey: "G",
    slapKey: "B",
    left: ["KeyV"],
    right: ["KeyN"],
    fart: ["KeyG"],
    slap: ["KeyB"],
  },
};

export const CONTROL_KINDS: readonly ControlScheme[] = ["wasd", "arrows", "ijkl", "vgbn"];

export type TouchInputState = {
  move: -1 | 0 | 1;
  fart: boolean;
  slap: boolean;
};

/**
 * In 3rd-person chase view from behind the raft:
 * Left (A / ←) steps the hippo toward the LEFT side of the raft (+1 in logic polar angle),
 * Right (D / →) steps toward the RIGHT side (-1 in logic polar angle).
 */
export function readPlayerInput(
  scheme: ControlScheme,
  keys: ReadonlySet<string>,
  seq: number,
  touch?: TouchInputState,
  allowBothOnline?: boolean,
): PlayerInput {
  const def = CONTROL_SCHEMES[scheme];
  let left = def.left.some((code) => keys.has(code));
  let right = def.right.some((code) => keys.has(code));
  let fart = def.fart.some((code) => keys.has(code));
  let slap = def.slap.some((code) => keys.has(code));

  if (allowBothOnline) {
    const alt = scheme === "wasd" ? CONTROL_SCHEMES.arrows : CONTROL_SCHEMES.wasd;
    left = left || alt.left.some((code) => keys.has(code));
    right = right || alt.right.some((code) => keys.has(code));
    fart = fart || alt.fart.some((code) => keys.has(code));
    slap = slap || alt.slap.some((code) => keys.has(code));
  }

  let move: -1 | 0 | 1 = left === right ? 0 : left ? 1 : -1;
  if (touch) {
    if (touch.move !== 0) move = touch.move;
    if (touch.fart) fart = true;
    if (touch.slap) slap = true;
  }

  return { move, fart, slap, seq };
}

export function isBoundCode(schemes: readonly ControlScheme[], code: string, allowBothOnline: boolean): boolean {
  const check = allowBothOnline ? (["wasd", "arrows"] as const) : schemes;
  return check.some((s) => {
    const def = CONTROL_SCHEMES[s];
    return def.left.includes(code) || def.right.includes(code) || def.fart.includes(code) || def.slap.includes(code);
  });
}
