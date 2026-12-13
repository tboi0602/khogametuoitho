import { createRequire } from "node:module";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next")] }));
const root = "public/games/bleach-vs-naruto/player";
const dir = path.join(root, "assets/face");
const names = (await readdir(dir)).filter(name => name.endsWith(".png")).sort();
const entries = {};
const files = [];
let size = 0;
for (let i = 0; i < names.length; i += 4) {
  const batch = names.slice(i, i + 4);
  const data = await Promise.all(batch.map(async name => {
    const raw = await readFile(path.join(dir, name));
    const indexed = await sharp(raw).png({palette:true, colours:256, dither:0.35, effort:4}).toBuffer();
    return indexed.length < raw.length ? indexed : raw;
  }));
  for (const [index, bytes] of data.entries()) {
    entries[batch[index]] = [size, bytes.length];
    size += bytes.length;
    files.push(bytes);
  }
}
if (size > 24 * 1024 * 1024) throw new Error("Pack exceeds hosting budget " + size);
const buffer = Buffer.concat(files);
const hash = createHash("sha256").update(buffer).digest("hex").slice(0,16);
const file = "portraits-" + hash + ".bin";
await writeFile(path.join(root, file), buffer);
await writeFile(path.join(root,"portraits.json"), JSON.stringify({file, size, entries}));
console.log(names.length, file, size);
