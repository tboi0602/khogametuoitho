import { afterEach, expect, it, vi } from "vitest";
import { gameKeyboard } from "./game-keyboard";
afterEach(() => vi.unstubAllGlobals());
function setup() {
  const doc = Object.assign(new EventTarget(), {
    fullscreenElement: null as unknown,
  });
  const root = {
    requestFullscreen: async () => {
      doc.fullscreenElement = root;
    },
  };
  const api = { lock: vi.fn().mockResolvedValue(undefined), unlock: vi.fn() };
  vi.stubGlobal("document", doc);
  vi.stubGlobal("navigator", { keyboard: api });
  return {
    doc,
    api,
    keys: gameKeyboard({ parentElement: root } as unknown as HTMLCanvasElement),
  };
}
it("requests W only after entering fullscreen and releases the lock on exit", async () => {
  const { doc, api, keys } = setup();
  expect(api.lock).not.toHaveBeenCalled();
  await keys.toggle();
  expect(api.lock).toHaveBeenCalledWith(expect.arrayContaining(["KeyW"]));
  expect(api.lock.mock.calls[0][0]).not.toContain("Escape");
  expect(keys.active).toBe(true);
  doc.fullscreenElement = null;
  doc.dispatchEvent(new Event("fullscreenchange"));
  expect(api.unlock).toHaveBeenCalledOnce();
  expect(keys.active).toBe(false);
  keys.dispose();
});
it("shows a safe fallback if keyboard lock is denied", async () => {
  const { keys, api } = setup();
  api.lock.mockRejectedValueOnce(new Error("denied"));
  await keys.toggle();
  expect(keys.active).toBe(false);
  expect(keys.status).toContain("V");
  keys.dispose();
});
