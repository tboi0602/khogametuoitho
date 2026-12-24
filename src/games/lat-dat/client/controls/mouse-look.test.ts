import { afterEach, expect, it, vi } from "vitest";
import { mouseLook } from "./mouse-look";

afterEach(() => vi.unstubAllGlobals());

it.each(["missing", "denied", "throws"])("starts and resumes when pointer lock is %s", async (mode) => {
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal("window", new EventTarget());
  const canvas = new EventTarget() as HTMLCanvasElement;
  if (mode === "denied") canvas.requestPointerLock = () => Promise.reject(new Error("denied"));
  if (mode === "throws") canvas.requestPointerLock = () => { throw new Error("sandbox"); };
  const change = vi.fn();
  const mouse = mouseLook(canvas, change);
  try {
    mouse.lock();
    await Promise.resolve();
    document.dispatchEvent(Object.assign(new Event("mousedown"), { button: 0 }));
    expect(mouse.state.left).toBe(true);
    window.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
    expect(mouse.state.left).toBe(false);
    mouse.lock();
    window.dispatchEvent(new Event("blur"));
    expect(change.mock.calls).toEqual([[true], [false], [true], [false]]);
  } finally {
    mouse.dispose();
  }
});
