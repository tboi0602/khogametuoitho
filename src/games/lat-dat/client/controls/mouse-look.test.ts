import { afterEach, expect, it, vi } from "vitest";
import { mouseLook } from "./mouse-look";

afterEach(() => vi.unstubAllGlobals());

it("allows a near-vertical view during flight and restores the normal aiming limit on return", () => {
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal("window", new EventTarget());
  const mouse = mouseLook(new EventTarget() as HTMLCanvasElement, vi.fn());
  const down = () => document.dispatchEvent(Object.assign(new Event("mousemove"), { movementX: 0, movementY: 1000 }));
  try {
    mouse.lock();
    down();
    const limit = mouse.state.pitch;
    mouse.setFreeLook(true);
    down();
    expect(mouse.state.pitch).toBeLessThan(-1.5);
    expect(mouse.state.pitch).toBeGreaterThan(-Math.PI / 2);
    mouse.setFreeLook(false);
    down();
    expect(mouse.state.pitch).toBe(limit);
  } finally {
    mouse.dispose();
  }
});

it.each(["missing", "denied", "throws"])("starts and resumes when pointer lock is %s", async (mode) => {
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal("window", new EventTarget());
  const canvas = new EventTarget() as HTMLCanvasElement;
  if (mode === "denied") canvas.requestPointerLock = () => Promise.reject(new Error("denied"));
  if (mode === "throws")
    canvas.requestPointerLock = () => {
      throw new Error("sandbox");
    };
  const change = vi.fn();
  const mouse = mouseLook(canvas, change);
  try {
    mouse.lock();
    await Promise.resolve();
    document.dispatchEvent(Object.assign(new Event("mousedown"), { button: 0 }));
    expect(mouse.state.left).toBe(true);
    document.dispatchEvent(Object.assign(new Event("mouseup"), { button: 0 }));
    expect(mouse.state.left).toBe(false);
    expect(mouse.takePresses()).toEqual({ left: true, right: false });
    expect(mouse.takePresses().left).toBe(false);
    window.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
    expect(mouse.state.left).toBe(false);
    mouse.lock();
    window.dispatchEvent(new Event("blur"));
    expect(change.mock.calls).toEqual([[true], [false], [true], [false]]);
  } finally {
    mouse.dispose();
  }
});
