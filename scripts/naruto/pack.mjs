import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { compactLaunch } from "./compact-swf.mjs";

const root = process.argv[2] || "out/games/bleach-vs-naruto/player/";
const read = name => readFileSync(root + name);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const files = {};
const images = {};
const launch = [];
const wasm = {};
mkdirSync(root + "packs", { recursive: true });
function add(name, data) {
  files[name] = [hash(data), data.length];
  if (name.startsWith("packs/")) writeFileSync(root + name, data);
  return name;
}
const parts = JSON.parse(read("parts.json"))["launch.swf"];
const swf = Buffer.concat(Array.from({ length: parts[0] }, (_, i) => read("launch.swf.part" + i)));
if (swf.length !== parts[1]) throw Error("Incomplete launch SWF");
const compact = compactLaunch(swf);
const step = 7 * 1024 * 1024;
for (let i = 0; i < compact.length; i += step) {
  launch.push(add("packs/start-" + launch.length + ".part", compact.subarray(i, i + step)));
}
for (const name of readdirSync(root + "ruffle").filter(n => n.endsWith(".wasm"))) {
  const path = "ruffle/" + name;
  wasm[path] = add("packs/" + name + ".part", gzipSync(read(path)));
}
let size = 0, index = 0, buffers = [];
function flush() {
  if (!size) return;
  add("packs/images-" + index++ + ".part", Buffer.concat(buffers));
  buffers = [];
  size = 0;
}
// Only preload map thumbnails that can appear in the selector.
const mapFiles = new Set(Array.from(read("assets/config/map.xml").toString().matchAll(/url="(assets\/map\/[^"]+)"/g), m => m[1]));
// Ruffle reads images serially. Keep the measured order as a hint only.
// Additional images stay reachable and sort after the known assets.
const order = new Map(readFileSync(new URL("./image-order.txt", import.meta.url), "utf8")
  .trim().split(/\r?\n/).map((path,i)=>[path,i]));
const rank = name => order.get("assets/"+name.replaceAll("\\","/")) ?? order.size;
const entries = readdirSync(root + "assets", { recursive: true }).sort();
const identical = new Map();
for (const name of entries.sort((a,b)=>rank(a)-rank(b))) {
  const path = "assets/" + name.replaceAll("\\", "/");
  if (path.startsWith("assets/map/") && !mapFiles.has(path)) continue;
  if (/^assets\/(face|map)\/.*\.(png|jpg)$/i.test(path)) {
    const original = read(path);
    let bytes = original;
    try {
      const image = sharp(original);
      const meta = await image.metadata();
      // Preserve exact dimensions and transparent edges in Flash.
      const encoded = await (meta.hasAlpha
        ? image.png({ palette: true, quality: 84, effort: 2 })
        : image.jpeg({ quality: 84 })).toBuffer();
      if (encoded.length < bytes.length) bytes = encoded;
    } catch { console.warn("Using original", path); }
    const digest = hash(bytes);
    if (identical.has(digest)) {
      images[path] = identical.get(digest);
      continue;
    }
    if (size + bytes.length > step) flush();
    images[path] = ["packs/images-" + index + ".part", size, bytes.length, bytes[0] === 255 ? "image/jpeg" : "image/png"];
    identical.set(digest,images[path]);
    buffers.push(bytes);
    size += bytes.length;
  } else if (/\.(swf|xml|mp3|png)$/i.test(path)) add(path, read(path));
}
flush();
writeFileSync(root + "startup.json", JSON.stringify({ files, images, launch, wasm }));
console.log("Naruto startup bytes", { launch: compact.length, images: Object.values(images).reduce((n,a)=>n+a[2],0), packs: index });
