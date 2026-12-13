// Supply an extracted CC0 source directory (credits.txt) or pass --check.
import { zipSync, unzipSync } from "fflate";
import ffmpeg from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdtempSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
const root = process.argv[2],
  out = "public/games/mist-herd/audio",
  check = root === "--check";
if (!root) throw Error("Pass source directory or --check");
mkdirSync(out, { recursive: true });
const sources = check ? [] : readdirSync(root, { recursive: true });
const rate = 24000;
const staging = check ? null : mkdtempSync(join(tmpdir(), "mist-herd-"));
const packs = { steps: {}, actions: {}, forest: {} };
function pcm(path) {
  const bytes = execFileSync(
    process.env.FFMPEG_PATH || ffmpeg,
    [
      "-v",
      "error",
      "-i",
      typeof path === "string" ? path : "pipe:0",
      "-ac",
      "1",
      "-ar",
      String(rate),
      "-f",
      "f32le",
      "-",
    ],
    { maxBuffer: 32e6, input: typeof path === "string" ? undefined : path },
  );
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
}
const credits = [
  "Hươu Giữa Sương • CC0 1.0 • https://creativecommons.org/publicdomain/zero/1.0/",
  "Excerpts, mono, trim, fades, gain normalization, MP3. Freesound source names refer to the sound ID.",
  "Original scores for Hươu Giữa Sương, synthesized without external samples: woodland.pack — Hươu nhảy chân sáo (120 BPM); midnight.pack — Đuổi bắt dưới trăng (144 BPM). Separate from the CC0 effects.",
  "",
];
const groups = {};
function clip(key, artist, pack, file, duration, start = 0) {
  const name = key + "-" + (groups[key] ?? 0) + ".mp3";
  groups[key] = (groups[key] ?? 0) + 1;
  const url =
    typeof pack === "number"
      ? "https://freesound.org/people/" + artist + "/sounds/" + pack + "/"
      : "https://opengameart.org/content/" + pack;
  credits.push(
    [name, artist, url, file, start + "s", duration + "s"].join(" | "),
  );
  if (check) return;
  const path = sources.find(
    (p) =>
      basename(p) === file &&
      (typeof pack === "number" ||
        p.startsWith(pack === "forest-bird-sounds" ? "Forest Birds" : pack)),
  );
  if (!path) throw Error(file);
  let a = pcm(join(root, path)).slice(
    Math.round(rate * start),
    Math.round(rate * (start + duration)),
  );
  const peak = a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const onset = a.findIndex((x) => Math.abs(x) > 0.05 * peak);
  a = a.slice(Math.max(0, onset - 144));
  const rms = Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
  const gain = Math.min(0.595 / peak, 0.125 / rms);
  for (let i = 0; i < a.length; i++)
    a[i] *=
      gain *
      Math.min(
        1,
        i / 64,
        (a.length - 1 - i) / Math.min(rate * 0.05, a.length * 0.2),
      );
  execFileSync(
    process.env.FFMPEG_PATH || ffmpeg,
    [
      "-v",
      "error",
      "-y",
      "-f",
      "f32le",
      "-ar",
      String(rate),
      "-ac",
      "1",
      "-i",
      "-",
      "-b:a",
      "80k",
      join(staging, name),
    ],
    { input: Buffer.from(a.buffer) },
  );
  const dest = [
    "grass",
    "floor",
    "soil",
    "snow",
    "bridge",
    "water",
    "draw",
    "release",
    "land",
  ].includes(key)
    ? packs.steps
    : ["fire", "bird", "owl", "cricket", "leaves", "drop", "twigs"].includes(
          key,
        )
      ? packs.forest
      : packs.actions;
  dest[name] = readFileSync(join(staging, name));
}
function free(key, user, id, len, ...starts) {
  for (const t of starts) clip(key, user, id, id + ".mp3", len, t);
}
free("grass", "Yuval", 206030, 0.44, 0.2, 1, 1.69, 2.4);
const tiny = "fantasy-sound-effects-tinysized-sfx",
  wood = "100-cc0-metal-and-wood-sfx";
for (let i = 1; i <= 4; i++) {
  clip(
    "soil",
    "Fantozzi",
    "fantozzis-footsteps-grasssand-stone",
    "Fantozzi-Sand" + (i === 4 ? "R1" : "L" + i) + ".flac",
    0.38,
  );
  clip(
    "snow",
    "qubodup",
    "4-dry-snow-steps",
    "snow_step_dry-0" + i + ".flac",
    0.46,
  );
  clip(
    "floor",
    "mikeask",
    "steps-in-wood-floor",
    "steps%20in%20wood%20floor.wav",
    0.38,
    [0, 0.075, 0.56, 1.1, 1.61][i],
  );
  clip("bridge", "rubberduck", wood, "wood_hit_0" + i + ".ogg", 0.3);
  clip(
    "water",
    "Peludo",
    "water-splash-and-sand-footsteps",
    "splash" + ((i % 2) + 1) + "_0.wav",
    0.46,
    i > 2 ? 0.14 : 0,
  );
}
free("draw", "Paveroux", 490556, 0.48, 0);
free("release", "saturdaysoundguy", 394178, 0.48, 0);
free("release", "saturdaysoundguy", 394179, 0.29, 0);
free("wood", "Mythmazter", 708223, 0.57, 0.32);
for (let i = 1; i <= 2; i++) {
  clip("flight", "Vehicle", tiny, "tube-plastic-whoosh-0" + i + ".wav", 0.49);
  clip("wood", "rubberduck", wood, "wood_hit_0" + (i + 5) + ".ogg", 0.42);
  clip("rock", "rubberduck", wood, "metal_hit_0" + i + ".ogg", 0.35);
  clip("creak", "rubberduck", wood, "wood_squeak_0" + i + ".ogg", 0.72);
  clip("close", "rubberduck", wood, "wood_slam_0" + i + ".ogg", 0.53);
  clip("twigs", "Vehicle", tiny, "wood-twigs-break-0" + i + ".wav", 0.42);
  clip("drop", "Vehicle", tiny, "water-drop-0" + i + ".wav", 0.49);
  clip("look", "Vehicle", tiny, "quiver-leather-squeeze-0" + i + ".wav", 0.28);
  clip("hit", "Vehicle", tiny, "mud-steps-0" + i + ".wav", 0.34);
}
clip("open", "rubberduck", wood, "door_open_01.ogg", 0.85);
clip("land", "Vehicle", tiny, "boots-leather-jump-01.wav", 0.42);
free("eat", "Framefive", 143117, 0.38, 1.5, 2.5, 3.12);
free("call", "IchBinChrist", 407631, 0.78, 0.6, 1.42, 2.95);
for (const t of [0.15, 1.47, 2.56])
  clip("roar", "Darsycho", "monster-snarls", "monster-snarls_0.ogg", 1.02, t);
for (const t of [0.41, 1.89, 2.84])
  clip(
    "strike",
    "Darsycho",
    "monster-snarls",
    "monster-snarls-2_0.ogg",
    0.55,
    t,
  );
for (const t of [0, 0.94, 1.84])
  clip("fire", "AntumDeluge", "fire-crackling", "fire-1.wav", 0.88, t);
for (let i = 1; i <= 8; i++)
  clip(
    "bird",
    "pauliuw",
    "forest-bird-sounds",
    "Forest Birds " + i + ".wav",
    1.1,
  );
free("owl", "Elanor1995", 688869, 1.49, 2.4, 7.52);
free("owl", "Patrick_Corra", 745208, 1.81, 5.5);
free("cricket", "yellowdogcc", 883298, 1.66, 0.26, 3.7);
free("leaves", "Yuval", 206030, 0.86, 5.33, 8.3);
const manifest = "src/games/mist-herd/client/audio/engine/samples.json";
if (!check) {
  for (const [name, pack] of Object.entries(packs))
    writeFileSync(join(out, name + ".pack"), zipSync(pack, { level: 0 }));
  writeFileSync(manifest, JSON.stringify(groups, null, 2) + "\n");
  writeFileSync(join(out, "credits.txt"), credits.join("\n") + "\n");
}
if (
  JSON.stringify(groups) !== JSON.stringify(JSON.parse(readFileSync(manifest)))
)
  throw Error("Sample manifest mismatch");
const log = readFileSync(join(out, "credits.txt"), "utf8").replaceAll("\r", "");
let bytes = Buffer.byteLength(log),
  clips = 0,
  max = 0,
  seconds = 0;
const all = {};
for (const group of Object.keys(packs)) {
  const data = readFileSync(join(out, group + ".pack"));
  bytes += data.length;
  Object.assign(all, unzipSync(data));
}
for (const [key, count] of Object.entries(groups))
  for (let i = 0; i < count; i++)
    if (!all[key + "-" + i + ".mp3"]) throw Error(key + " " + i);
for (const [file, data] of Object.entries(all)) {
  const a = pcm(data);
  const peak = a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  if (
    !log.includes(file + " | ") ||
    peak > 10 ** (-3 / 20) ||
    peak < 0.01 ||
    a.length < rate * 0.045 ||
    a.length > rate * 2
  )
    throw Error(file + " peak " + peak + " duration " + a.length / rate);
  max = Math.max(peak, max);
  seconds += a.length / rate;

  clips++;
}
if (
  bytes > 600000 ||
  clips !== credits.length - 4 ||
  !credits.every((line) => log.includes(line))
)
  throw Error("Check credits and size " + bytes);
console.log({ clips, bytes, seconds, peakDB: 20 * Math.log10(max) });
