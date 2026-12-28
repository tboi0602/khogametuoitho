import { useEffect, useState } from "react";
import type { DubView } from "../../logic/types";
import { loadAudio } from "../api/dub-api";
import type { Cue, Hush } from "../media/dub-mixer";
import type { DubTake } from "../../logic/types";

type Loaded = { signature: string; cues: Cue[]; bed: AudioBuffer | null; loaded: number; error: string; musicDone: boolean; musicFailed: boolean };

const EMPTY = { cues: [], bed: null, loaded: 0, error: "", musicDone: false, musicFailed: false };

/**
 * Downloads and decodes every recorded line once, and the background music when the host
 * added one, for playback and for the merged file. The music is extra: if it cannot be loaded,
 * the dub still plays with the recorded lines alone.
 */
/**
 * Where the clip's own sound gives way to a recording: the line, widened to everything the
 * recording covers, so a line typed shorter than the speech does not let the old voice through.
 */
export function hushOf(line: { start: number; end: number }, take: Pick<DubTake, "offset" | "duration">): Hush {
  const at = line.start + take.offset;
  return { start: Math.max(0, Math.min(line.start, at)), end: Math.max(line.end, at + take.duration) };
}

export function useDubCues(view: DubView) {
  const music = view.video?.music ?? "";
  const signature = music + "#" + view.lines.map(l => `${l.id}:${view.takes[l.id]?.key ?? ""}`).join("|");
  const [state, setState] = useState<Loaded>({ signature: "", ...EMPTY });
  useEffect(() => {
    if (typeof OfflineAudioContext === "undefined") return;
    // Decoding needs no speakers; the buffers then play in any context.
    const context = new OfflineAudioContext(1, 1, 48000);
    let cancelled = false;
    const update = (patch: Partial<Loaded>) => { if (!cancelled) setState(s => ({ ...(s.signature === signature ? s : { signature, ...EMPTY }), ...patch })); };
    const lines = view.lines.filter(l => view.takes[l.id]);
    let loaded = 0;
    Promise.all(lines.map(async line => {
      const take = view.takes[line.id];
      const buffer = await loadAudio(context, take.key);
      update({ loaded: ++loaded });
      return { buffer, at: line.start + take.offset };
    })).then(cues => update({ cues, loaded: lines.length }), () => update({ error: "Có câu chưa tải được. Bạn thử tải lại trang." }));
    if (!music) update({ musicDone: true });
    else loadAudio(context, music).then(bed => update({ bed, musicDone: true }), () => update({ musicDone: true, musicFailed: true }));
    return () => { cancelled = true; };
    // `signature` names exactly the takes this reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  const total = view.lines.filter(l => view.takes[l.id]).length;
  // Lines nobody recorded keep the clip's own sound.
  const hushes = view.lines.filter(l => view.takes[l.id]).map(l => hushOf(l, view.takes[l.id]));
  const current = state.signature === signature ? state : EMPTY;
  const voices = current.loaded === total && current.cues.length === total;
  return {
    cues: current.cues, hushes, bed: current.bed, loaded: current.loaded, error: current.error, total,
    musicFailed: current.musicFailed,
    /** Waiting is "voices" or "music"; null once everything that can load has. */
    waiting: current.error ? null : !voices ? "voices" as const : !current.musicDone ? "music" as const : null,
    ready: voices && current.musicDone && !current.error,
  };
}
