import fs from "node:fs";
import path from "node:path";

const WORDS_DIR = path.resolve("public/games/ve-doan-tu/words");
const MANIFEST_PATH = path.join(WORDS_DIR, "manifest.json");

const labels = JSON.parse(fs.readFileSync("src/games/ve-doan-tu/logic/words/category-labels.json", "utf8"));
const VALID_CATEGORIES = new Set(Object.keys(labels));

function fold(s) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const errors = [];
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
if (manifest.schema !== 1 || !Array.isArray(manifest.packs) || manifest.packs.length === 0) {
  errors.push("Invalid manifest schema or empty packs array");
}

const seen = new Map();
const perCategory = Object.fromEntries([...VALID_CATEGORIES].map((c) => [c, 0]));
let total = 0;
let easyCount = 0;

for (const packMeta of manifest.packs ?? []) {
  const packPath = path.join(WORDS_DIR, packMeta.file);
  if (!fs.existsSync(packPath)) {
    errors.push(`Missing pack file: ${packMeta.file}`);
    continue;
  }
  const pack = JSON.parse(fs.readFileSync(packPath, "utf8"));
  if (!Array.isArray(pack.words)) {
    errors.push(`Pack ${packMeta.file} missing words array`);
    continue;
  }
  if (pack.words.length !== packMeta.words) {
    errors.push(`Pack ${packMeta.file} count mismatch: manifest=${packMeta.words}, actual=${pack.words.length}`);
  }
  for (const w of pack.words) {
    if (typeof w.t !== "string" || w.t.trim().length < 2 || w.t.length > 26) {
      errors.push(`Invalid text in ${packMeta.file}: ${JSON.stringify(w)}`);
      continue;
    }
    if (!VALID_CATEGORIES.has(w.c)) {
      errors.push(`Invalid category '${w.c}' for '${w.t}'`);
      continue;
    }
    if (w.l !== 1 && w.l !== 2) {
      errors.push(`Invalid level '${w.l}' for '${w.t}'`);
      continue;
    }
    const key = fold(w.t);
    if (!key) {
      errors.push(`Empty folded key for '${w.t}'`);
      continue;
    }
    if (seen.has(key)) {
      errors.push(`Duplicate folded word '${w.t}' (conflicts with '${seen.get(key)}')`);
      continue;
    }
    seen.set(key, w.t);
    perCategory[w.c]++;
    total++;
    if (w.l === 1) easyCount++;
    if (w.a !== undefined && (!Array.isArray(w.a) || !w.a.every((x) => typeof x === "string" && fold(x).length > 0))) {
      errors.push(`Invalid aliases for '${w.t}'`);
      continue;
    }
    for (const alias of w.a ?? []) {
      const aliasKey = fold(alias);
      if (seen.has(aliasKey)) {
        errors.push(`Alias '${alias}' for '${w.t}' conflicts with '${seen.get(aliasKey)}'`);
      }
      seen.set(aliasKey, w.t);
    }
  }
}

for (const [cat, count] of Object.entries(perCategory)) {
  if (count < 60) errors.push(`Category '${cat}' has only ${count} words (minimum 60)`);
}

const easyRatio = total > 0 ? easyCount / total : 0;
if (easyRatio < 0.5) {
  errors.push(`Easy word ratio ${(easyRatio * 100).toFixed(1)}% is below 50%`);
}

if (errors.length > 0) {
  console.error("Word bank validation failed:");
  for (const e of errors.slice(0, 30)) console.error("  -", e);
  if (errors.length > 30) console.error(`  ... and ${errors.length - 30} more`);
  process.exit(1);
}

console.log(
  `Word bank OK: ${total} words across ${VALID_CATEGORIES.size} categories (${(easyRatio * 100).toFixed(1)}% easy, ${manifest.packs.length} packs).`,
);
