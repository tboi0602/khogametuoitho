import { createRequire } from "node:module";
import { readdir } from "node:fs/promises";
import path from "node:path";
const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next")] }));
async function encode(file, target, width, quality) {
  await sharp(file).resize({ width, withoutEnlargement: true }).webp({quality, effort: 5}).toFile(target);
}
const root = "public/games";
for (const game of await readdir(root)) {
  const dir = path.join(root,game);
  if (!(await readdir(dir)).includes("key-art.png")) continue;
  for (const width of [640,1280]) {
    await encode(path.join(dir,"key-art.png"),path.join(dir,"cover-"+width+".webp"),width,84);
  }
}
const assets = path.join(root,"tank-maze/assets");
for (const name of await readdir(assets, {recursive:true})) {
  if (!/^(tanks|pickups)[\\/].*\.png$/.test(name)) continue;
  const file = path.join(assets,name);
  await encode(file,file.replace(/\.png$/, ".webp"),name.startsWith("pickups") ? 128 : 320,92);
}
