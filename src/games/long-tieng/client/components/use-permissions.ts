"use client";
import { useCallback, useEffect, useState } from "react";
import { openMic } from "../media/mic-recorder";

export type MicState = "checking" | "ask" | "allowed" | "blocked" | "missing";

type Activation = { userActivation?: { hasBeenActive: boolean } };
const hasTapped = () => (navigator as Navigator & Activation).userActivation?.hasBeenActive ?? false;

/**
 * Everything the game needs from the browser, asked as soon as a player joins instead of mid-game:
 * the microphone (the browser's prompt opens right away), and one tap on the page so the finished
 * dub can play sound without another "press to listen".
 */
export function usePermissions() {
  const [mic, setMic] = useState<MicState>("checking");
  const [sound, setSound] = useState(() => typeof navigator !== "undefined" && hasTapped());
  const ask = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setMic("missing"); return; }
    try {
      const stream = await openMic();
      stream.getTracks().forEach(track => track.stop());
      setMic("allowed");
    } catch { setMic("blocked"); }
  }, []);
  useEffect(() => {
    let live = true;
    const tapped = () => setSound(true);
    // "click", not "pointerdown": the bar hides after the tap lands, so the page does not move under it.
    window.addEventListener("click", tapped, { once: true, capture: true });
    window.addEventListener("keydown", tapped, { once: true, capture: true });
    void (async () => {
      let status: PermissionState | null = null;
      try { status = (await navigator.permissions?.query({ name: "microphone" as PermissionName }))?.state ?? null; } catch { status = null; }
      if (!live) return;
      if (status === "granted") setMic("allowed");
      else if (status === "denied") setMic("blocked");
      else { setMic("ask"); void ask(); }
    })();
    return () => {
      live = false;
      window.removeEventListener("click", tapped, { capture: true });
      window.removeEventListener("keydown", tapped, { capture: true });
    };
  }, [ask]);
  /** The button's tap both asks for the microphone again and counts as the tap that allows sound. */
  const allow = useCallback(() => { setSound(true); if (mic !== "allowed") void ask(); }, [ask, mic]);
  return { mic, sound, allow };
}
