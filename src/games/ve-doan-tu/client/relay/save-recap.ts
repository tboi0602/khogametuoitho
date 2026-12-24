import type { Op } from "../../logic/canvas-ops";
import type { RelayView } from "../../logic/relay/types";
import { NO_GUESS } from "../export/slides";
import { saveDrawing } from "../gallery/gallery-store";

/** Keep each drawing as soon as it has been shown to everyone. */
export function saveRevealedDrawings(view: RelayView, drawings: ReadonlyMap<string, readonly Op[]>): void {
  if (!view.recap) return;
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? "Người chơi";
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
