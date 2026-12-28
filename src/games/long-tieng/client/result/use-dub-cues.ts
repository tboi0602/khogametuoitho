import { useEffect, useState } from "react";
import type { DubView } from "../../logic/types";
import { loadAudio } from "../api/dub-api";
import type { Cue, Hush } from "../media/dub-mixer";

type Loaded = { signature: string; cues: Cue[]; hushes: Hush[]; bed: AudioBuffer | null; loaded: number; error: string };

const EMPTY = { cues: [], hushes: [], bed: null, loaded: 0, error: "" };

/**
 * Downloads and decodes every recorded line once, and the background music when the host
 * separated it, for playback and for the merged file.
 */
export function useDubCues(view: DubView) {
  const music = view.video?.music ?? "";
  const signature = music + "#" + view.lines.map(l => `${l.id}:${view.takes[l.id]?.key ?? ""}`).join("|");
  const [state, setState] = useState<Loaded>({ signature: "", ...EMPTY });
  useEffect(() => {
    if (typeof OfflineAudioContext === "undefined") return;
    // Decoding needs no speakers; the buffers then play in any context.
    const context = new OfflineAudioContext(1, 1, 48000);
    let cancelled = false;
    const lines = view.lines.filter(l => view.takes[l.id]);
    let loaded = 0;
    void Promise.all(lines.map(async line => {
      const take = view.takes[line.id];
      const buffer = await loadAudio(context, take.key);
      loaded++;
      if (!cancelled) setState(s => ({ ...(s.signature === signature ? s : { signature, ...EMPTY }), loaded }));
      return { buffer, at: line.start + take.offset };
    })).then(async cues => {
      const bed = music ? await loadAudio(context, music) : null;
      if (!cancelled) setState({ signature, cues, hushes: lines.map(l => ({ start: l.start, end: l.end })), bed, loaded: lines.length, error: "" });
    }, () => { if (!cancelled) setState(s => ({ ...s, signature, error: "Có câu chưa tải được. Bạn thử tải lại trang." })); });
    return () => { cancelled = true; };
    // `signature` names exactly the takes this reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  const total = view.lines.filter(l => view.takes[l.id]).length;
  const current = state.signature === signature ? state : EMPTY;
  return { cues: current.cues, hushes: current.hushes, bed: current.bed, loaded: current.loaded, error: current.error, total };
}
