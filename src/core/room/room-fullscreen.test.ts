import { afterEach, expect, it, vi } from "vitest";
import { enterRoomFullscreen, leaveRoomFullscreen } from "./room-fullscreen";

afterEach(() => vi.unstubAllGlobals());

function browser() {
  const keyboard = { lock: vi.fn().mockResolvedValue(undefined), unlock: vi.fn() };
  const page = {
    fullscreenElement: {} as object | null,
    pointerLockElement: {} as object | null,
    exitFullscreen: vi.fn(async () => { page.fullscreenElement = null; }),
    exitPointerLock: vi.fn(() => { page.pointerLockElement = null; }),
    documentElement: { requestFullscreen: vi.fn(async () => { page.fullscreenElement = {}; }) },
  };
  vi.stubGlobal("document", page);
  vi.stubGlobal("navigator", { keyboard });
  return { page, keyboard };
}

it("releases keyboard, mouse and fullscreen when the room closes", async () => {
  const { page, keyboard } = browser();
  await enterRoomFullscreen();
  leaveRoomFullscreen();
  expect(keyboard.unlock).toHaveBeenCalled();
  expect(page.exitPointerLock).toHaveBeenCalledOnce();
  expect(page.exitFullscreen).toHaveBeenCalledOnce();
  leaveRoomFullscreen();
  expect(page.exitFullscreen).toHaveBeenCalledOnce();
});

it("exits a late fullscreen request after the host has disconnected", async () => {
  const { page, keyboard } = browser();
  page.fullscreenElement = null;
  let finish!: () => void;
  page.documentElement.requestFullscreen.mockImplementation(() => new Promise<void>(resolve => {
    finish = () => { page.fullscreenElement = {}; resolve(); };
  }));
  const entering = enterRoomFullscreen();
  leaveRoomFullscreen();
  finish();
  await entering;
  expect(page.exitFullscreen).toHaveBeenCalledOnce();
  expect(keyboard.lock).not.toHaveBeenCalled();
});
