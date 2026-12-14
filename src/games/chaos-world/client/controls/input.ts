import { idle, type Input } from "../../logic/model";
import { viewHeight, viewWidth } from "../../logic/arena";
import { pointerMovement } from "./pointer-movement";

export type Control = "attack" | "special" | "use" | "toss";

export function connectInput(canvas: HTMLCanvasElement, changed: () => void,
  toWorld: (x: number, y: number) => { x: number; y: number }) {
  const buttons = new Map<number, Control>();
  let aim: { x: number; y: number } | null = null;
  let drag: number | null = null;
  let facing = 1;
  let jumping = false;
  let mouseButtons = 0;
  let wheelAction: "use" | "toss" | null = null;
  let lastWheel = -Infinity;

  const setAim = (event: MouseEvent) => {
    const bounds = canvas.getBoundingClientRect();
    aim = { x: (event.clientX - bounds.left) * viewWidth / bounds.width, y: (event.clientY - bounds.top) * viewHeight / bounds.height };
  };
  const move = (event: PointerEvent) => {
    if (drag !== null ? event.pointerId !== drag : event.pointerType === "touch") return;
    setAim(event);
  };
  const down = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || drag !== null) return;
    drag = event.pointerId;
    canvas.setPointerCapture(drag);
    event.preventDefault();
    setAim(event);
    changed();
  };
  const mouseDown = (event: MouseEvent) => {
    if (drag !== null || (event.button !== 0 && event.button !== 2)) return;
    event.preventDefault();
    mouseButtons = event.buttons & 3;
    setAim(event);
    changed();
  };
  const mouseUp = (event: MouseEvent) => {
    if (!mouseButtons) return;
    mouseButtons = event.buttons & 3;
    changed();
  };
  const release = (event: PointerEvent) => {
    let dirty = buttons.delete(event.pointerId);
    if (event.pointerId === drag) {
      drag = null;
      aim = null;
      dirty = true;
    }
    if (event.type === "pointercancel" && event.pointerType === "mouse" && mouseButtons) {
      mouseButtons = 0;
      dirty = true;
    }
    if (dirty) changed();
  };
  const leave = () => {
    if (drag !== null) return;
    aim = null;
    mouseButtons = 0;
    changed();
  };
  const clear = () => {
    buttons.clear();
    jumping = false;
    drag = null;
    leave();
  };
  const context = (event: Event) => event.preventDefault();
  const wheel = (event: WheelEvent) => {
    if (!event.deltaY || event.ctrlKey) return;
    event.preventDefault();
    const now = performance.now();
    const gap = now - lastWheel;
    lastWheel = now;
    if (gap < 170) return;
    setAim(event);
    wheelAction = event.deltaY < 0 ? "use" : "toss";
    changed();
    wheelAction = null;
    changed();
  };

  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("mouseup", mouseUp);
  window.addEventListener("blur", clear);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("mousedown", mouseDown);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("contextmenu", context);
  canvas.addEventListener("wheel", wheel, { passive: false });

  return {
    hold(id: number, control: Control) { buttons.set(id, control); changed(); },
    clear,
    read(x: number, y: number): Input {
      const target = aim ? toWorld(aim.x, aim.y) : null;
      const movement = pointerMovement(target, x, y, facing, jumping);
      jumping = movement.jump;
      if (Math.abs(movement.aimX) > 0.12) facing = movement.aimX < 0 ? -1 : 1;
      const pressed = [...buttons.values()];
      return { ...idle, ...movement, attack: Boolean(mouseButtons & 1) || pressed.includes("attack"),
        special: Boolean(mouseButtons & 2) || pressed.includes("special"),
        use: wheelAction === "use" || pressed.includes("use"), toss: wheelAction === "toss" || pressed.includes("toss") };
    },
    dispose() {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("mouseup", mouseUp);
      window.removeEventListener("blur", clear);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("mousedown", mouseDown);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("lostpointercapture", release);
      canvas.removeEventListener("contextmenu", context);
      canvas.removeEventListener("wheel", wheel);
    },
  };
}
