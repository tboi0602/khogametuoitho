import { inflateSync, deflateSync } from "node:zlib";

// Rewrite only the known background in the embedded selection movie.
// Keep a changed vendor movie intact unless all 36 bitmap definitions match.
function rewrite(movie, visit) {
  if (movie.toString("ascii", 0, 3) !== "CWS") return movie;
  const body = inflateSync(movie.subarray(8));
  let pos = Math.ceil((5 + 4 * (body[0] >> 3)) / 8) + 4;
  const chunks = [body.subarray(0, pos)];
  let changed = false;
  while (pos + 2 <= body.length) {
    const start = pos;
    const tag = body.readUInt16LE(pos);
    pos += 2;
    let size = tag & 63;
    if (size === 63) {
      size = body.readUInt32LE(pos);
      pos += 4;
    }
    const data = body.subarray(pos, pos + size);
    pos += size;
    const result = visit(tag >> 6, data);
    if (result === data) chunks.push(body.subarray(start, pos));
    else {
      changed = true;
      if (!result) continue;
      const header = Buffer.alloc(6);
      header.writeUInt16LE(tag | 63);
      header.writeUInt32LE(result.length, 2);
      chunks.push(header, result);
    }
    if (!tag) break;
  }
  if (!changed) return movie;
  const raw = Buffer.concat([...chunks, body.subarray(pos)]);
  const header = Buffer.from(movie.subarray(0, 8));
  header.writeUInt32LE(raw.length + 8, 4);
  return Buffer.concat([header, deflateSync(raw)]);
}

export function compactLaunch(movie) {
  return rewrite(movie, (type, data) => {
    if (type !== 87 || data.readUInt16LE() !== 7) return data;
    const ids = new Set();
    let first;
    const inner = rewrite(data.subarray(6), (kind, tag) => {
      if (kind === 36 && tag.length === 665102) {
        const id = tag.readUInt16LE();
        if (id === 107) first = tag.subarray(2);
        if (id >= 107 && id <= 142 && first?.equals(tag.subarray(2))) {
          ids.add(id);
          if (id !== 107) return null;
        }
      }
      // DefineShape with a single repeating bitmap fill after the bounds.
      if (kind === 2 && tag.length === 45 && tag[2] === 120 &&
          tag[11] === 1 && tag[12] === 64 && ids.has(tag.readUInt16LE(13))) {
        const shape = Buffer.from(tag);
        shape.writeUInt16LE(107, 13);
        return shape;
      }
      return tag;
    });
    return ids.size === 36 ? Buffer.concat([data.subarray(0, 6), inner]) : data;
  });
}
