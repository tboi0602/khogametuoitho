import type { Player } from "@/core/game/contracts";
import type { View } from "../logic/rules";

/** Only the host transitions the shared room; all players may vote/request. */
export function createEndSession(options: {
  players: () => readonly Player[];
  openLounge: () => void;
  nextRound: () => Promise<boolean>;
  onError: (message: string) => void;
}) {
  let started = false;
  let loungeOpened = false;
  let disposed = false;
  return {
    update(view: View) {
      if (disposed || view.phase !== "end") return;
      if (view.loungeRequested) {
        if (!loungeOpened) {
          loungeOpened = true;
          options.openLounge();
        }
        return;
      }
      const players = options.players();
      if (started || players.length < 2 || !players.every(p => view.again.includes(p.id))) return;
      started = true;
      void options.nextRound().then(ok => {
        if (!ok && !disposed && !loungeOpened) options.onError("Không thể bắt đầu vòng mới. Hãy quay về sảnh.");
      }).catch(() => {
        if (!disposed && !loungeOpened) options.onError("Không thể bắt đầu vòng mới. Hãy quay về sảnh.");
      });
    },
    dispose() { disposed = true; },
  };
}
