import { STITCH_HEIGHT, type Op } from "../../logic/canvas-ops";
import type { RelayView } from "../../logic/relay/types";
import { artistNames, NO_GUESS } from "../export/slides";
import { saveDrawing } from "../gallery/gallery-store";

/** Keep each drawing as soon as it has been shown to everyone. */
export function saveRevealedDrawings(view: RelayView, drawings: ReadonlyMap<string, readonly Op[]>): void {
  if (!view.recap) return;
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? "Người chơi";
  if (view.mode === "stitch") return saveStitched(view, drawings, nameOf);
  view.recap.chains.forEach((chain, c) => {
    let word = "";
    chain.entries.forEach((entry, e) => {
      if (entry.kind === "text") {
        if (!entry.skipped) word = entry.text;
        return;
      }
      const ops = drawings.get(entry.id);
      if (!ops?.length || ops.length < entry.total) return;
      const next = chain.entries[e + 1];
      saveDrawing({
        matchId: view.matchId,
        order: c * 100 + e,
        mode: "relay",
        group: c,
        groupLabel: `Từ của ${nameOf(chain.ownerId)}`,
        word,
        drawer: nameOf(entry.playerId),
        ...(next?.kind === "text" && { guess: next.skipped ? NO_GUESS : next.text }),
        ops,
      });
    });
  });
}

/** A stitched picture is kept once all of its parts have been shown. */
function saveStitched(view: RelayView, drawings: ReadonlyMap<string, readonly Op[]>, nameOf: (id: string) => string): void {
  view.recap?.chains.forEach((chain, c) => {
    if (chain.entries.length < view.steps) return;
    const drawn = chain.entries.flatMap((entry) => entry.kind === "drawing" ? [entry] : []);
    const parts = drawn.map((entry) => drawings.get(entry.id) ?? []);
    if (!parts.some((ops) => ops.length) || parts.some((ops, i) => ops.length < drawn[i].total)) return;
    const word = chain.entries.find((entry) => entry.kind === "text");
    saveDrawing({
      matchId: view.matchId,
      order: c,
      mode: "stitch",
      partHeight: STITCH_HEIGHT,
      group: 0,
      groupLabel: "Tranh ghép",
      word: word?.text ?? "",
      drawer: artistNames(drawn.map((entry) => nameOf(entry.playerId))),
      ops: [],
      parts,
    });
  });
}
