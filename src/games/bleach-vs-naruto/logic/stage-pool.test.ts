import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { expect, it } from "vitest";

const root = "public/games/bleach-vs-naruto/player/";
const maps = readFileSync(root + "assets/config/map.xml", "utf8");
const missions = readFileSync(root + "assets/config/mission.xml", "utf8");

// In these maps the floor clip contains one placed object per jump platform.
// Some stages have a named but empty clip, so the name alone is insufficient.
function tags(bytes: Buffer, offset: number) {
  const entries = [];
  while (offset + 2 <= bytes.length) {
    const header = bytes.readUInt16LE(offset);
    offset += 2;
    let length = header & 63;
    if (length === 63) {
      length = bytes.readUInt32LE(offset);
      offset += 4;
    }
    entries.push({ type: header >> 6, data: bytes.subarray(offset, offset + length) });
    offset += length;
  }
  return entries;
}

function hasPlatforms(file: Buffer) {
  const body = file[0] === 67 ? inflateSync(file.subarray(8)) : file.subarray(8);
  const entries = tags(body, Math.ceil((5 + 4 * (body[0] >> 3)) / 8) + 4);
  const placed = (tag: { type: number }) => tag.type === 26 || tag.type === 70;
  const floor = entries.find(t => placed(t) && t.data.includes("floor\0"));
  if (!floor) return false;
  const id = floor.data.readUInt16LE(floor.type === 26 ? 3 : 4);
  const clip = entries.find(t => t.type === 39 && t.data.readUInt16LE() === id);
  return !!clip && tags(clip.data, 4).some(placed);
}

it("offers only stages with jump platforms, including random and mission pools", () => {
  const ids = new Set<string>();
  for (const [, id, body] of maps.matchAll(/<map id="([^"]+)"[^>]*>([\s\S]*?)<\/map>/g)) {
    if (id === "random") continue;
    const path = body.match(/<file url="([^"]+)"/)?.[1];
    expect(path, id).toBeTruthy();
    expect(hasPlatforms(readFileSync(root + path)), id).toBe(true);
    ids.add(id);
  }
  expect(ids.size).toBeGreaterThan(0);
  for (const [, id] of missions.matchAll(/\bmap="([^"]+)"/g)) {
    expect(ids.has(id), id).toBe(true);
  }
});
