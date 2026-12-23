type KeyboardApi = { lock(codes: string[]): Promise<void>; unlock(): void };
export function gameKeyboard(canvas: HTMLCanvasElement) {
  const root = canvas.parentElement;
  const api =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { keyboard?: KeyboardApi }).keyboard
      : undefined;
  let status = "",
    active = false,
    disposed = false;
  function unlock() {
    if (active) api?.unlock();
    active = false;
    status = "";
  }
  function change() {
    if (document.fullscreenElement !== root) unlock();
  }
  document.addEventListener("fullscreenchange", change);
  async function toggle() {
    if (!root) return;
    if (document.fullscreenElement === root) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    try {
      await root.requestFullscreen();
      if (!api || disposed || document.fullscreenElement !== root) {
        status = "Dùng V để cúi";
        return;
      }
      await api.lock([
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "KeyR",
        "KeyF",
        "KeyQ",
        "KeyT",
        "KeyZ",
      ]);
      if (disposed || document.fullscreenElement !== root) {
        api.unlock();
        return;
      }
      active = true;
      status = "Đã khóa phím di chuyển";
    } catch {
      status = "Không khóa được phím · Dùng V để cúi";
    }
  }
  return {
    get active() {
      return active;
    },
    get status() {
      return status;
    },
    toggle,
    dispose() {
      disposed = true;
      unlock();
      document.removeEventListener("fullscreenchange", change);
    },
  };
}
