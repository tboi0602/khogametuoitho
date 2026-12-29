"use client";
import { useEffect, useRef } from "react";
import { clipVideoUrl, saveClipThumb, type ClipSummary } from "../api/clips-api";
import { makeThumb } from "../media/clip-thumb";

/** Clips already tried on this page, so a video that fails is not loaded again and again. */
const tried = new Set<string>();

/**
 * Gives older clips a card picture: one at a time, the owner's browser takes a frame from each clip
 * that has none and stores it. `onThumb` gets the picture's address as each one is saved.
 */
export function useClipThumbs(clips: readonly ClipSummary[] | null, onThumb: (id: string, thumb: string) => void) {
  const latest = useRef(onThumb);
  useEffect(() => { latest.current = onThumb; });
  useEffect(() => {
    const next = clips?.find(clip => !clip.thumb && !tried.has(clip.id));
    if (!next) return;
    tried.add(next.id);
    let live = true;
    void makeThumb(clipVideoUrl(next.id))
      .then(jpeg => saveClipThumb(next.id, jpeg))
      .then(answer => { if (answer.ok && live) latest.current(next.id, answer.data.thumb); })
      .catch(() => {});
    return () => { live = false; };
  }, [clips]);
}
