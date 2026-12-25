"use client";

import { useEffect } from "react";
import { enterRoomFullscreen, lockRoomKeys, unlockRoomKeys } from "./room-fullscreen";
export { enterRoomFullscreen } from "./room-fullscreen";

export function useRoomBrowser(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let pending = false;
    const retry = () => {
      if (!pending) return;
      pending = false;
      void enterRoomFullscreen().catch(() => { if (!disposed) pending = true; });
    };
    void enterRoomFullscreen().catch(() => { if (!disposed) pending = true; });
    const keydown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const reserved = ["f5", "f11"].includes(key) ||
        (!!document.fullscreenElement && key === "escape" && !document.querySelector("dialog[open]")) ||
        ((event.ctrlKey || event.metaKey) && ["r", "w", "t", "n", "l", "p"].includes(key)) ||
        (event.altKey && ["arrowleft", "arrowright", "home"].includes(key));
      if (reserved) {
        event.preventDefault();
        if (key !== "escape") event.stopImmediatePropagation();
      }
    };
    const fullscreenChanged = () => {
      if (!document.fullscreenElement) pending = true;
      if (document.fullscreenElement) void lockRoomKeys();
      else unlockRoomKeys();
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("pointerup", retry, true);
    window.addEventListener("keydown", retry, true);
    window.addEventListener("keydown", keydown, true);
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("fullscreenchange", fullscreenChanged);
    return () => {
      disposed = true;
      window.removeEventListener("pointerup", retry, true);
      window.removeEventListener("keydown", retry, true);
      window.removeEventListener("keydown", keydown, true);
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("fullscreenchange", fullscreenChanged);
      unlockRoomKeys();
    };
  }, [enabled]);
}
