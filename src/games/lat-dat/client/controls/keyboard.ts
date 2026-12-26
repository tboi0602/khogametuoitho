const FORWARD = ["KeyW", "ArrowUp"];
const BACK = ["KeyS", "ArrowDown"];
const LEFT = ["KeyA", "ArrowLeft"];
const RIGHT = ["KeyD", "ArrowRight"];
const JUMP = ["Space"];
const SPRINT = ["ShiftLeft", "ShiftRight"];
const CROUCH = ["KeyZ"];
const ALL = new Set([...FORWARD, ...BACK, ...LEFT, ...RIGHT, ...JUMP, ...SPRINT, ...CROUCH]);

/** WASD / arrows to walk, Space to jump. Keys are released when the window loses focus. */
export function keyboard() {
  const held = new Set<string>();
  const down = (e: KeyboardEvent) => {
    if (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable]")) return;
    if (!ALL.has(e.code)) return;
    e.preventDefault();
    held.add(e.code);
  };
  const up = (e: KeyboardEvent) => held.delete(e.code);
  const clear = () => held.clear();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  const any = (codes: string[]) => codes.some((c) => held.has(c));
  return {
    read() {
      return {
        mx: (any(RIGHT) ? 1 : 0) - (any(LEFT) ? 1 : 0),
        mz: (any(FORWARD) ? 1 : 0) - (any(BACK) ? 1 : 0),
        jump: any(JUMP),
        sprint: any(SPRINT),
        crouch: any(CROUCH),
      };
    },
    dispose() {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    },
  };
}
