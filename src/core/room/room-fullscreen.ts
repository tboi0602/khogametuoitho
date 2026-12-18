type KeyboardLock = { lock(keys: string[]): Promise<void>; unlock(): void };
function keyboardLock() {
  return (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;
}
let active = false;

export async function lockRoomKeys() {
  if (!active || !document.fullscreenElement) return;
  try {
    await keyboardLock()?.lock(["Escape", "F5", "F11", "KeyR", "KeyW", "KeyT", "KeyN", "KeyL", "KeyP"]);
    if (!active || !document.fullscreenElement) keyboardLock()?.unlock();
  } catch {
    // Unsupported or denied keyboard lock keeps the keydown fallback.
  }
}

export function unlockRoomKeys() { keyboardLock()?.unlock(); }

export function leaveRoomFullscreen() {
  active = false;
  unlockRoomKeys();
  if (document.pointerLockElement) document.exitPointerLock();
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
}

export async function enterRoomFullscreen() {
  active = true;
  if (!document.fullscreenElement) {
    const options: FullscreenOptions & { keyboardLock: string } = { keyboardLock: "browser" };
    await document.documentElement.requestFullscreen(options);
  }
  // The host can disconnect while the browser is still accepting fullscreen.
  if (!active) { leaveRoomFullscreen(); return; }
  await lockRoomKeys();
}
