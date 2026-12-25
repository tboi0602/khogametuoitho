"use client";

import { useEffect } from "react";
import { syncNow } from "@/core/account/session";
import { subscribeGallery } from "@/games/ve-doan-tu/client/gallery/gallery-store";

const EVERY_MS = 30_000;
const AFTER_DRAWING_MS = 4_000;

/** Saves to the account in the background. Does nothing for guests. */
export function AccountSync() {
  useEffect(() => {
    const sync = () => void syncNow();
    let soon: number | undefined;
    const stop = subscribeGallery(() => {
      window.clearTimeout(soon);
      soon = window.setTimeout(sync, AFTER_DRAWING_MS);
    });
    const every = window.setInterval(sync, EVERY_MS);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      stop();
      window.clearTimeout(soon);
      window.clearInterval(every);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return null;
}
