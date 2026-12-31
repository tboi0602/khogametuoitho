import { PITCH_MAX, PITCH_MIN } from "../../logic/actions";

const SENSITIVITY = 0.0024;
const FREE_PITCH = Math.PI / 2 - 0.01;

/**
 * Mouse with optional pointer capture: movement turns the camera (and therefore where the arms reach),
 * left/right buttons hold the left/right hand. Releasing the lock drops both hands.
 */
export function mouseLook(canvas: HTMLCanvasElement, onLockChange: (locked: boolean) => void) {
  const state = { yaw: 0, pitch: -0.15, left: false, right: false, locked: false };
  // Active play must also work in embedded browsers that deny pointer lock.
  // Preserve a quick press and release between two rendered frames.
  let tapped = 0;
  let captured = false;
  let frozen = false;
  let freeLook = false;
  let disposed = false;
  const pause = () => {
    if (!state.locked) return;
    tapped = 0;
    state.locked = state.left = state.right = false;
    onLockChange(false);
    captured = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
  const escape = (e: KeyboardEvent) => {
    if (frozen) return;
    if (e.key === "Escape") pause();
  };
  const move = (e: MouseEvent) => {
    if (!state.locked || frozen) return;
    state.yaw -= e.movementX * SENSITIVITY;
    const pitch = state.pitch - e.movementY * SENSITIVITY;
    state.pitch = freeLook
      ? Math.max(-FREE_PITCH, Math.min(FREE_PITCH, pitch))
      : Math.max(PITCH_MIN, Math.min(PITCH_MAX, pitch));
  };
  const down = (e: MouseEvent) => {
    if (!state.locked || frozen) return;
    if (e.button === 0) {
      state.left = true;
      tapped |= 1;
    }
    if (e.button === 2) {
      state.right = true;
      tapped |= 2;
    }
  };
  const up = (e: MouseEvent) => {
    if (e.button === 0) state.left = false;
    if (e.button === 2) state.right = false;
  };
  const menu = (e: Event) => e.preventDefault();
  const lockChange = () => {
    const owns = document.pointerLockElement === canvas;
    if (owns && !state.locked) document.exitPointerLock();
    if (!owns && captured) pause();
    captured = owns;
  };
  window.addEventListener("keydown", escape);
  window.addEventListener("blur", pause);
  document.addEventListener("mousemove", move);
  document.addEventListener("mousedown", down);
  document.addEventListener("mouseup", up);
  document.addEventListener("pointerlockchange", lockChange);
  canvas.addEventListener("contextmenu", menu);
  return {
    state,
    pause,
    takePresses() {
      const presses = tapped;
      tapped = 0;
      return { left: !!(presses & 1), right: !!(presses & 2) };
    },
    setFreeLook(next: boolean) {
      freeLook = next;
    },
    setFrozen(next: boolean) {
      if (frozen === next) return;
      frozen = next;
      if (frozen) {
        tapped = 0;
        state.left = false;
        state.right = false;
        if (document.pointerLockElement === canvas) document.exitPointerLock();
      }
    },
    lock() {
      if (disposed || frozen || state.locked) return;
      state.locked = true;
      onLockChange(true);
      try {
        const request = canvas.requestPointerLock?.();
        request?.catch(() => {
          /* Keep ordinary mouse movement enabled. */
        });
      } catch {
        // Some sandboxed browsers throw synchronously.
      }
    },
    dispose() {
      disposed = true;
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", pause);
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mousedown", down);
      document.removeEventListener("mouseup", up);
      document.removeEventListener("pointerlockchange", lockChange);
      canvas.removeEventListener("contextmenu", menu);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
  };
}
