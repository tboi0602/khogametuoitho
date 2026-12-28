import { useCallback, useEffect, useState, type MutableRefObject } from "react";

/**
 * The video's position, refreshed every frame while it plays. Returns a ref callback to put on
 * the `<video>`: it also fills `videoRef`, and works when the element appears after the first render.
 */
export function useClipTime(videoRef: MutableRefObject<HTMLVideoElement | null>) {
  const [element, setElement] = useState<HTMLVideoElement | null>(null);
  const [time, setTime] = useState(0);
  const ref = useCallback((node: HTMLVideoElement | null) => { videoRef.current = node; setElement(node); }, [videoRef]);
  useEffect(() => {
    if (!element) return;
    let frame = 0;
    const tick = () => { setTime(element.currentTime); if (!element.paused) frame = requestAnimationFrame(tick); };
    const start = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); };
    const once = () => setTime(element.currentTime);
    element.addEventListener("play", start);
    element.addEventListener("seeked", once);
    element.addEventListener("timeupdate", once);
    return () => { cancelAnimationFrame(frame); element.removeEventListener("play", start); element.removeEventListener("seeked", once); element.removeEventListener("timeupdate", once); };
  }, [element]);
  return [time, ref] as const;
}

export const clock = (seconds: number) => {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
};
