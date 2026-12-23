import type { Action } from "../../logic/actions";
import {
  piece,
  sharedLength,
  type Progress,
  type Piece,
  type Upload,
} from "../../logic/paint/transfer";
import { blank } from "../../logic/paint/skin";

export function paintSender() {
  let known = blank,
    knownSeq = 0;
  let pending: { skin: string; seq: number; offset: number } | undefined;
  function reset() {
    known = blank;
    knownSeq = 0;
    pending = undefined;
  }
  function send(
    skin: string,
    seq: number,
    base: number,
    progress?: Progress,
  ): Upload | undefined {
    if (pending && pending.seq === base) {
      known = pending.skin;
      knownSeq = base;
      pending = undefined;
    }
    if (seq <= base) return;
    if (!pending || pending.seq < base) {
      pending = {
        skin,
        seq,
        offset: base === knownSeq ? sharedLength(known, skin) : 0,
      };
    }
    const offset =
      progress?.seq === pending.seq ? progress.offset : pending.offset;
    return {
      type: "paintPart",
      base,
      ...piece(pending.skin, pending.seq, offset),
    };
  }
  return { send, reset };
}

export function paintReceiver() {
  const skins = new Map<string, string>();
  const buffer = new Map<string, string>();
  function reset() {
    skins.clear();
    buffer.clear();
  }
  function receive(u: Piece & { id: string }): Action {
    const prev = buffer.get(u.id) ?? "";
    const ack = (offset: number): Action => ({
      type: "received",
      id: u.id,
      seq: u.seq,
      offset,
    });
    if (prev.length < u.offset) return ack(0);
    const skin = prev.slice(0, u.offset) + u.skin;
    buffer.set(u.id, skin);
    if (!u.more) skins.set(u.id, skin);
    return ack(skin.length);
  }
  // A reconnect may have lost its local raster after the host received the ACK.
  function recover(
    players: ReadonlyArray<{ id: string; seq: number }>,
  ): Action | undefined {
    const missing = players.find((p) => p.seq > 0 && !buffer.has(p.id));
    if (missing)
      return { type: "received", id: missing.id, seq: missing.seq, offset: 0 };
  }
  return { receive, recover, reset, skins };
}
