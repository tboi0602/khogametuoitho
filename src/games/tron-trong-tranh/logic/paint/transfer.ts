import { blank, validSkin } from "./skin";

// Reserve the rest of the 16 KiB transport queue for the ten-player view.
export const pieceSize = 4096;
export type Picture = { id: string; seq: number; skin: string };
export type Piece = {
  seq: number;
  offset: number;
  skin: string;
  more: boolean;
};
export type Upload = Piece & { type: "paintPart"; base: number };
export type Progress = { seq: number; offset: number };

export function sharedLength(previous: string, next: string) {
  if (next.startsWith(previous)) return previous.length;
  if (previous.startsWith(next)) return next.length;
  let i = 0;
  while (i < previous.length && previous[i] === next[i]) i++;
  // A replacement within a stroke must include the complete brush header.
  return Math.max(0, next.lastIndexOf(".", i - 1));
}

export function piece(skin: string, seq: number, offset: number): Piece {
  const end = offset + pieceSize;
  return {
    seq,
    offset,
    skin: skin.slice(offset, end),
    more: end < skin.length,
  };
}

export function isUpload(a: Upload) {
  return (
    [a.base, a.seq, a.offset].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    a.seq > a.base &&
    typeof a.skin === "string" &&
    a.skin.length <= pieceSize &&
    /^[.a-zA-Z0-9_-]*$/.test(a.skin) &&
    typeof a.more === "boolean" &&
    (!a.more || a.skin.length === pieceSize)
  );
}

// Only commit complete drawings. An interrupted upload leaves the previous
// picture visible and the sender resumes at the last confirmed byte.
export function transfers() {
  const drafts = new Map<string, { seq: number; skin: string }>();
  const readers = new Map<string, Map<string, Progress>>();
  const previous = new Map<string, string>();
  function clear() {
    drafts.clear();
    readers.clear();
    previous.clear();
  }
  function progress(id: string) {
    const d = drafts.get(id);
    return d && { seq: d.seq, offset: d.skin.length };
  }
  function commit(p: Picture, skin: string, seq: number) {
    const keep = sharedLength(p.skin, skin);
    for (const offsets of readers.values()) {
      const cursor = offsets.get(p.id);
      if (cursor) cursor.offset = Math.min(cursor.offset, keep);
    }
    p.skin = skin;
    p.seq = seq;
    drafts.delete(p.id);
  }
  function accept(p: Picture, a: Upload) {
    if (a.base !== p.seq || !isUpload(a)) return false;
    const draft = drafts.get(p.id);
    const from = draft?.seq === a.seq ? draft.skin : p.skin;
    if (
      a.offset > from.length ||
      (draft?.seq === a.seq && a.offset !== from.length)
    )
      return false;
    const next = from.slice(0, a.offset) + a.skin;
    if (a.more) drafts.set(p.id, { seq: a.seq, skin: next });
    else {
      // The prefix was already checked. Validate only newly appended points
      // and stroke headers on the hot path, including mid-stroke continuations.
      if (!draft && a.offset === p.skin.length) {
        const split = a.skin.indexOf(".");
        const continuation = split < 0 ? a.skin : a.skin.slice(0, split);
        if (continuation.length % 6 || (continuation && p.skin.length === 6))
          return false;
        if (split >= 0 && !validSkin(blank + a.skin.slice(split))) return false;
      } else if (!validSkin(next)) return false;
      commit(p, next, a.seq);
    }
    return true;
  }
  function pending(id: string, items: Picture[]) {
    const offsets = readers.get(id);
    // Rotate through artists so a constantly moving brush cannot starve a peer.
    const start = items.findIndex((p) => p.id === previous.get(id)) + 1;
    let p: Picture | undefined;
    for (let i = 0; i < items.length; i++) {
      const item = items[(start + i) % items.length];
      const at = offsets?.get(item.id);
      if (!at || at.seq !== item.seq || at.offset !== item.skin.length) {
        p = item;
        break;
      }
    }
    if (!p) return;
    return {
      id: p.id,
      ...piece(p.skin, p.seq, offsets?.get(p.id)?.offset ?? 0),
    };
  }
  function received(id: string, p: Picture, offset = p.skin.length) {
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > p.skin.length)
      return false;
    let offsets = readers.get(id);
    if (!offsets) readers.set(id, (offsets = new Map()));
    offsets.set(p.id, { seq: p.seq, offset });
    previous.set(id, p.id);
    return true;
  }
  return { clear, progress, commit, accept, pending, received };
}
