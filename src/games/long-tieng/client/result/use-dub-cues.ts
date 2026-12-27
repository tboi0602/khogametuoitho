import { useEffect, useState } from "react";
import type { DubView } from "../../logic/types";
import { loadAudio } from "../api/dub-api";
import type { Cue, Hush } from "../media/dub-mixer";

type Loaded = { signature: string; cues: Cue[]; hushes: Hush[]; loaded: number; error: string };

/** Downloads and decodes every recorded line once, for playback and for the merged file. */
export function useDubCues(view: DubView) {
  const signature = view.lines.map(l => `${l.id}:${view.takes[l.id]?.key ?? ""}`).join("|");
  const [state, setState] = useState<Loaded>({ signature: "", cues: [], hushes: [], loaded: 0, error: "" });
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
      if (!cancelled) setState(s => ({ ...(s.signature === signature ? s : { signature, cues: [], hushes: [], error: "" }), loaded }));
      return { buffer, at: line.start + take.offset };
    })).then(cues => {
      if (!cancelled) setState({ signature, cues, hushes: lines.map(l => ({ start: l.start, end: l.end })), loaded: lines.length, error: "" });
    }, () => { if (!cancelled) setState(s => ({ ...s, signature, error: "Có câu chưa tải được. Bạn thử tải lại trang." })); });
    return () => { cancelled = true; };
    // `signature` names exactly the takes this reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  const total = view.lines.filter(l => view.takes[l.id]).length;
  const current = state.signature === signature ? state : { cues: [], hushes: [], loaded: 0, error: "" };
  return { cues: current.cues, hushes: current.hushes, loaded: current.loaded, error: current.error, total };
}
