import { afterEach, expect, it, vi } from "vitest";
import { controls } from "./input";
afterEach(() => vi.unstubAllGlobals());
function mockBrowser(denied = false) {
  const win = Object.assign(new EventTarget(), {
    matchMedia: () => ({ matches: true }),
  });
  const doc = Object.assign(new EventTarget(), {
    pointerLockElement: null as EventTarget | null,
    exitPointerLock() {
      this.pointerLockElement = null;
      doc.dispatchEvent(new Event("pointerlockchange"));
    },
  });
  const canvas = Object.assign(new EventTarget(), {
    requestPointerLock() {
      if (denied) throw new Error("unsupported");
      doc.pointerLockElement = canvas;
      doc.dispatchEvent(new Event("pointerlockchange"));
    },
  });
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", doc);
  vi.stubGlobal("navigator", { userActivation: { isActive: true } });
  vi.stubGlobal("HTMLButtonElement", class {});
  const free = vi.fn(),
    input = controls(canvas as unknown as HTMLCanvasElement, new Set(), free);
  const ctrl = () =>
    win.dispatchEvent(
      Object.assign(new Event("keydown"), { code: "ControlLeft" }),
    );
  return { ctrl, free, input, doc, canvas, win };
}
it("locks on entry, toggles with Ctrl and releases on disposal", () => {
  const { ctrl, input, free, doc, canvas } = mockBrowser();
  expect(doc.pointerLockElement).toBe(canvas);
  ctrl();
  expect(free).toHaveBeenLastCalledWith(true);
  expect(doc.pointerLockElement).toBeNull();
  ctrl();
  expect(doc.pointerLockElement).toBe(canvas);
  input.dispose();
  expect(doc.pointerLockElement).toBeNull();
  ctrl();
  expect(doc.pointerLockElement).toBeNull();
});
it("retains draw and release when the browser denies pointer lock", () => {
  const { input, canvas, win, free } = mockBrowser(true);
  expect(free).toHaveBeenLastCalledWith(false);
  canvas.dispatchEvent(Object.assign(new Event("pointerdown"), { button: 0 }));
  expect(input.read(true, false)).toMatchObject({ draw: true, use: false });
  win.dispatchEvent(Object.assign(new Event("pointerup"), { button: 0 }));
  expect(input.read(true, false)).toMatchObject({ draw: false, use: true });
  expect(input.read(true, false).use).toBe(false);
  input.dispose();
});

it("keeps binoculars independent of drawing and preserves the camera direction", () => {
  const { input, canvas, win } = mockBrowser();
  const look = input.update(0, true);
  canvas.dispatchEvent(Object.assign(new Event("pointerdown"), { button: 2 }));
  expect(input.read(true, false)).toMatchObject({
    ...look,
    aim: true,
    draw: false,
    use: false,
  });
  win.dispatchEvent(Object.assign(new Event("pointerup"), { button: 2 }));
  expect(input.read(true, false)).toMatchObject({
    aim: false,
    draw: false,
    use: false,
  });
  canvas.dispatchEvent(Object.assign(new Event("pointerdown"), { button: 0 }));
  expect(input.read(true, false)).toMatchObject({
    ...look,
    aim: false,
    draw: true,
  });
  input.dispose();
});

it("only zooms through binoculars, clamps 2–8 and resets on release", () => {
  const { input, canvas, win } = mockBrowser();
  const wheel = (deltaY: number) =>
    canvas.dispatchEvent(
      Object.assign(new Event("wheel", { cancelable: true }), {
        deltaY,
        deltaMode: 0,
      }),
    );
  input.read(true, false);
  expect(wheel(-100)).toBe(true);
  canvas.dispatchEvent(Object.assign(new Event("pointerdown"), { button: 2 }));
  expect(input.zoom).toBe(2);
  expect(wheel(100)).toBe(false);
  expect(input.zoom).toBe(2);
  for (let i = 0; i < 9; i++) wheel(-100);
  expect(input.zoom).toBe(8);
  wheel(100);
  expect(input.zoom).toBe(7);
  win.dispatchEvent(Object.assign(new Event("pointerup"), { button: 2 }));
  expect(input.zoom).toBe(2);
  input.dispose();
});
