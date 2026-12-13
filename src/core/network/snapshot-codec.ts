import { deflateSync, inflateSync } from "fflate";

// Independent packets allow late joins and recovery without a shared dictionary.
// 0xff cannot start a UTF-8 JSON document. The remaining header stores raw size.
const limit = 512 * 1024;
export function compressSnapshot(raw: Uint8Array<ArrayBuffer>) {
  if (raw.length < 768 || raw.length > limit) return raw;
  const packed = deflateSync(raw, { level: 1, mem: 2 });
  if (packed.length + 5 >= raw.length) return raw;
  const packet = new Uint8Array(packed.length + 5);
  packet[0] = 255;
  new DataView(packet.buffer).setUint32(1, raw.length);
  packet.set(packed, 5);
  return packet;
}

export function readPacket(data: ArrayBuffer | Uint8Array) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes[0] !== 255) return bytes;
  const size = new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint32(1);
  if (!size || size > limit || bytes.length >= size) throw new Error("Invalid snapshot size");
  const raw = inflateSync(bytes.subarray(5), { out: new Uint8Array(size + 1) });
  if (raw.length !== size) throw new Error("Incomplete snapshot");
  return raw;
}
