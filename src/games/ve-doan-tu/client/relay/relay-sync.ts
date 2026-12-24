import type { Op } from "../../logic/canvas-ops";
import { applyDelta } from "../../logic/op-log";
import { appendOp, createInkLog, sliceEnd } from "../../logic/relay/ink-log";
import { MAX_OPS_PER_MESSAGE } from "../../logic/relay/rules";
import type { RelayAction, RelayView } from "../../logic/relay/types";

const PUMP_MS = 100;
/** Snapshots carrying the received count come once a second. */
const RESEND_MS = 3000;
const RETRY_MS = 1000;
/** The room server refuses messages over 24 KB. */
const MESSAGE_BYTES = 18_000;
const MAX_HAVE = 60;

/**
 * Reliable delivery on top of a link that may drop messages while reconnecting:
 * own work is resent until the authority confirms it, received drawings are
 * acknowledged so snapshots only carry what is missing.
 */
export function createRelaySync(dispatch: (action: RelayAction) => void) {
  let matchId = "";
  let step = -1;
  let view: RelayView | undefined;
  let drawings = new Map<string, readonly Op[]>();
  const dirty = new Set<string>();

  let ink = createInkLog();
  let sent = 0;
  let lastInkAt = 0;
  let finishAt = Infinity;
  let text: string | null = null;
  let lastSubmitAt = -Infinity;
  let lastHaveAt = -Infinity;

  function resetStep(next: number) {
    step = next;
    ink = createInkLog();
    sent = 0;
    finishAt = Infinity;
    text = null;
    lastSubmitAt = -Infinity;
  }

  function sendHave(ids: string[], now: number) {
    if (!ids.length) return;
    lastHaveAt = now;
    dispatch({ type: "have", items: ids.slice(0, MAX_HAVE).map((id) => [id, drawings.get(id)?.length ?? 0]) });
  }

  function pump() {
    if (!view) return;
    const now = performance.now();
    if (dirty.size) {
      const ids = [...dirty];
      dirty.clear();
      sendHave(ids, now);
    } else if (view.phase === "final" && now - lastHaveAt >= RETRY_MS) {
      // The authority's clock has stopped, so the remaining data must be requested.
      const entries = view.recap?.chains.flatMap((chain) => chain.entries) ?? [];
      sendHave(entries.flatMap((e) =>
        e.kind === "drawing" && (drawings.get(e.id)?.length ?? 0) < e.total ? [e.id] : []), now);
    }

    if (view.submitted) return;
    if (view.phase === "draw") {
      if (sent < ink.ops.length) {
        const end = sliceEnd(ink, sent, MESSAGE_BYTES, MAX_OPS_PER_MESSAGE);
        dispatch({ type: "ink", step, base: sent, ops: ink.ops.slice(sent, end) });
        sent = end;
        lastInkAt = now;
      } else if (view.inkCount < sent && now - lastInkAt >= RESEND_MS) {
        sent = view.inkCount;
      } else if (now >= finishAt && now - lastSubmitAt >= RETRY_MS) {
        lastSubmitAt = now;
        dispatch({ type: "ink-done", step, total: ink.ops.length });
      }
    } else if (text !== null && now - lastSubmitAt >= RETRY_MS) {
      lastSubmitAt = now;
      dispatch({ type: "text", step, text });
    }
  }
  const timer = setInterval(pump, PUMP_MS);

  return {
    receive(next: RelayView) {
      if (next.matchId !== matchId) {
        matchId = next.matchId;
        drawings = new Map();
        dirty.clear();
        resetStep(next.step);
      } else if (next.step !== step) resetStep(next.step);
      view = next;
      if (next.drawings.length) {
        drawings = new Map(drawings);
        for (const delta of next.drawings) {
          const local = drawings.get(delta.id) ?? [];
          drawings.set(delta.id, applyDelta([...local], delta).next);
          // Also after a gap or duplicate: the count tells the sender where to resume.
          dirty.add(delta.id);
        }
      }
      return drawings;
    },
    /** Add the player's strokes. Returns everything drawn this step. */
    draw(ops: readonly Op[]): { ops: readonly Op[]; full: boolean } {
      const full = !ops.every((op) => appendOp(ink, op));
      return { ops: [...ink.ops], full };
    },
    /** `delayMs` leaves time for the board to flush the stroke in progress. */
    finishDrawing(delayMs: number) { finishAt = Math.min(finishAt, performance.now() + delayMs); },
    submitText(value: string) { text = value; },
    dispose() { clearInterval(timer); },
  };
}
