import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const TEX_OUT = path.join(ROOT, "public/games/tron-trong-tranh/textures");
const MODEL_OUT = path.join(ROOT, "public/games/tron-trong-tranh/models/mansion");
const TIERS = [
  { name: "low", size: 512, q: 76 },
  { name: "med", size: 1024, q: 82 },
  { name: "high", size: 2048, q: 86 },
];

// Real photographic CC0 textures from Poly Haven mapped to game finishes.
const POLYHAVEN_TEXTURES = [
  { finish: "brick_aged", asset: "red_brick", tint: [0.76, 0.62, 0.56] },
  { finish: "mahogany", asset: "dark_wood", tint: [0.68, 0.52, 0.42] },
  { finish: "parquet", asset: "herringbone_parquet", tint: [0.85, 0.78, 0.7] },
  { finish: "marble", asset: "marble_01", tint: [0.98, 0.96, 0.92] },
  { finish: "concrete_raw", asset: "concrete_floor_02", tint: [0.78, 0.8, 0.82] },
  { finish: "wood", asset: "wood_planks_dirt", tint: [0.78, 0.66, 0.56] },
];

// Real photographic CC0 3D models from Poly Haven packed as self-contained GLB.
const POLYHAVEN_MODELS = [
  { name: "horse_statue", asset: "horse_statue_01", texSize: 512 },
  { name: "chandelier", asset: "Chandelier_01", texSize: 512 },
  { name: "vase", asset: "antique_ceramic_vase_01", texSize: 512 },
  { name: "armchair", asset: "ArmChair_01", texSize: 512 },
  { name: "dining_chair", asset: "dining_chair_02", texSize: 512 },
  { name: "round_table", asset: "coffee_table_round_01", texSize: 512 },
  { name: "drawer_cabinet", asset: "drawer_cabinet", texSize: 512 },
  { name: "mirror", asset: "ornate_mirror_01", texSize: 512 },
  { name: "fire_extinguisher", asset: "korean_fire_extinguisher_01", texSize: 512 },
  { name: "suitcase", asset: "vintage_suitcase", texSize: 512 },
  { name: "ladder", asset: "ladder_sectioned_01", texSize: 512 },
  { name: "bookshelf", asset: "wooden_bookshelf_worn", texSize: 512 },
  { name: "marble_bust", asset: "marble_bust_01", texSize: 512 },
  { name: "propane_tank", asset: "propane_tank", texSize: 512 },
  { name: "metal_rack", asset: "worn_metal_rack", texSize: 512 },
  { name: "wine_bottles", asset: "wine_bottles_01", texSize: 512 },
  { name: "cardboard_box", asset: "cardboard_box_01", texSize: 512 },
  { name: "trashbag", asset: "trashbag", texSize: 512 },
  { name: "barrel", asset: "Barrel_01", texSize: 512 },
  { name: "broom", asset: "wooden_broom", texSize: 512 },
];

async function fetchBuf(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "khogametuoitho-asset-builder/1.0" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "khogametuoitho-asset-builder/1.0" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function pickUrl(channel) {
  if (!channel) return null;
  for (const res of ["2k", "1k"]) {
    const slot = channel[res];
    if (!slot) continue;
    for (const fmt of ["jpg", "png"]) {
      if (slot[fmt]?.url) return slot[fmt].url;
    }
  }
  return null;
}

async function writeTieredTexture(finish, albedoBuf, normalBuf, ormBuf, tint) {
  for (const tier of TIERS) {
    const dir = path.join(TEX_OUT, finish, tier.name);
    await fs.mkdir(dir, { recursive: true });
    let alb = sharp(albedoBuf).resize(tier.size, tier.size, { fit: "fill" });
    if (tint) {
      alb = alb.linear(tint, [0, 0, 0]);
    }
    await alb.webp({ quality: tier.q }).toFile(path.join(dir, "albedo.webp"));
    // Runtime pbr-loader disables normal/orm on low tier and shares 1024px med
    // detail maps across med & high tiers to save VRAM, so only emit med detail maps.
    if (tier.name === "med") {
      if (normalBuf) {
        await sharp(normalBuf)
          .resize(tier.size, tier.size, { fit: "fill" })
          .webp({ quality: tier.q })
          .toFile(path.join(dir, "normal.webp"));
      }
      if (ormBuf) {
        await sharp(ormBuf)
          .resize(tier.size, tier.size, { fit: "fill" })
          .webp({ quality: tier.q })
          .toFile(path.join(dir, "orm.webp"));
      }
    }
  }
}

async function buildPolyHavenTextures() {
  for (const item of POLYHAVEN_TEXTURES) {
    const sentinel = path.join(TEX_OUT, item.finish, "high", "albedo.webp");
    if (await exists(sentinel)) {
      console.log(`  [skip tex] ${item.finish}`);
      continue;
    }
    console.log(`  [fetch tex] ${item.finish} <- Poly Haven ${item.asset}`);
    const files = await fetchJson(`https://api.polyhaven.com/files/${item.asset}`);
    const diffUrl = pickUrl(files.Diffuse);
    const norUrl = pickUrl(files.nor_gl) || pickUrl(files.Bump);
    const armUrl = pickUrl(files.arm);
    const [diff, nor, arm] = await Promise.all([
      fetchBuf(diffUrl),
      norUrl ? fetchBuf(norUrl) : null,
      armUrl ? fetchBuf(armUrl) : null,
    ]);
    await writeTieredTexture(item.finish, diff, nor, arm, item.tint);
  }
}

/** Synthesize crisp 2048px architectural vector PBR sets (Damask, Checker, Marble Dot, Emerald Tile, Kitchen Tile, Hex Blue, Coffered Ceiling). */
function damaskSvg(bg, mid, fg, wear = false) {
  const motif = `
    <g id="m">
      <path d="M256 26 C356 80 370 210 256 256 C370 302 356 432 256 486 C156 432 142 302 256 256 C142 210 156 80 256 26 Z" fill="${fg}" opacity="0.92"/>
      <ellipse cx="256" cy="256" rx="58" ry="88" fill="${bg}"/>
      <path d="M256 178 C294 214 292 298 256 334 C220 298 218 214 256 178 Z" fill="${fg}"/>
      <path d="M256 64 C290 100 288 136 256 160 C224 136 222 100 256 64 Z" fill="${mid}"/>
      <path d="M256 352 C290 376 288 412 256 448 C224 412 222 376 256 352 Z" fill="${mid}"/>
      <path d="M138 140 C190 120 218 164 196 208 C154 202 126 174 138 140 Z" fill="${fg}"/>
      <path d="M374 140 C322 120 294 164 316 208 C358 202 386 174 374 140 Z" fill="${fg}"/>
      <path d="M138 372 C190 392 218 348 196 304 C154 310 126 338 138 372 Z" fill="${fg}"/>
      <path d="M374 372 C322 392 294 348 316 304 C358 310 386 338 374 372 Z" fill="${fg}"/>
      <circle cx="96" cy="256" r="24" fill="${mid}"/>
      <circle cx="416" cy="256" r="24" fill="${mid}"/>
      <path d="M72 256 C108 214 148 228 156 256 C148 284 108 298 72 256 Z" fill="${fg}" opacity="0.8"/>
      <path d="M440 256 C404 214 364 228 356 256 C364 284 404 298 440 256 Z" fill="${fg}" opacity="0.8"/>
      <circle cx="256" cy="256" r="14" fill="${bg}"/>
    </g>`;
  const wearLayer = wear
    ? `<g fill="#dcdad0" opacity="0.55">
        <ellipse cx="180" cy="410" rx="8" ry="26" transform="rotate(8 180 410)"/>
        <ellipse cx="780" cy="260" rx="6" ry="22" transform="rotate(-11 780 260)"/>
        <ellipse cx="520" cy="870" rx="10" ry="30" transform="rotate(4 520 870)"/>
        <ellipse cx="940" cy="690" rx="7" ry="18" transform="rotate(-6 940 690)"/>
        <circle cx="310" cy="760" r="7"/>
        <circle cx="670" cy="140" r="6"/>
      </g>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs>${motif}</defs>
    <rect width="1024" height="1024" fill="${bg}"/>
    <g opacity="0.16" stroke="#000" stroke-width="2">
      <line x1="512" y1="0" x2="512" y2="1024"/>
      <line x1="1023" y1="0" x2="1023" y2="1024"/>
    </g>
    <use href="#m" x="0" y="0"/>
    <use href="#m" x="512" y="0"/>
    <use href="#m" x="-256" y="512"/>
    <use href="#m" x="256" y="512"/>
    <use href="#m" x="768" y="512"/>
    ${wearLayer}
  </svg>`;
}

function checkerSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#ebe7dc"/>
    <rect x="0" y="0" width="512" height="512" fill="#18191c"/>
    <rect x="512" y="512" width="512" height="512" fill="#18191c"/>
    <g stroke="#585650" stroke-width="6" fill="none">
      <rect x="3" y="3" width="506" height="506"/>
      <rect x="515" y="3" width="506" height="506"/>
      <rect x="3" y="515" width="506" height="506"/>
      <rect x="515" y="515" width="506" height="506"/>
    </g>
    <g stroke="#ffffff" stroke-opacity="0.06" stroke-width="4" fill="none">
      <path d="M20 120 Q180 200 490 90"/><path d="M540 600 Q760 720 990 580"/>
    </g>
    <g stroke="#9a9386" stroke-opacity="0.18" stroke-width="5" fill="none">
      <path d="M530 140 Q740 240 990 120"/><path d="M40 680 Q260 800 490 660"/>
    </g>
  </svg>`;
}

function marbleDotSvg() {
  const diamonds = [
    [0, 0], [512, 0], [1024, 0],
    [0, 512], [512, 512], [1024, 512],
    [0, 1024], [512, 1024], [1024, 1024],
  ]
    .map(([x, y]) => `<polygon points="${x},${y - 52} ${x + 52},${y} ${x},${y + 52} ${x - 52},${y}" fill="#222325"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#d8cbb2"/>
    <g stroke="#b2a38a" stroke-width="4" fill="none">
      <rect x="0" y="0" width="512" height="512"/><rect x="512" y="0" width="512" height="512"/>
      <rect x="0" y="512" width="512" height="512"/><rect x="512" y="512" width="512" height="512"/>
    </g>
    <g stroke="#b7a78e" stroke-opacity="0.34" stroke-width="10" fill="none">
      <path d="M40 160 C220 90 360 320 490 220"/>
      <path d="M550 80 C680 280 860 150 980 410"/>
      <path d="M90 600 C250 760 400 620 480 940"/>
      <path d="M570 620 C720 820 880 710 990 950"/>
    </g>
    ${diamonds}
  </svg>`;
}

function emeraldTileSvg() {
  const cells = [];
  const n = 6, step = 1024 / n;
  const tones = ["#0e7c62", "#0b6e56", "#138c6e", "#0c755b", "#108265", "#09664f"];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const col = tones[(r * 7 + c * 3) % tones.length];
      cells.push(`<rect x="${c * step + 5}" y="${r * step + 5}" width="${step - 10}" height="${step - 10}" rx="4" fill="${col}"/>`);
      cells.push(`<rect x="${c * step + 12}" y="${r * step + 12}" width="${step - 24}" height="${step - 24}" rx="2" fill="none" stroke="#36b595" stroke-opacity="0.22" stroke-width="4"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#1e302b"/>${cells.join("")}
  </svg>`;
}

function kitchenTileSvg() {
  const cells = [];
  const n = 4, step = 256;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const x = c * step, y = r * step;
      cells.push(`<rect x="${x + 4}" y="${y + 4}" width="248" height="248" fill="#b4babe"/>`);
      cells.push(`<rect x="${x + 34}" y="${y + 34}" width="188" height="188" fill="none" stroke="#969da2" stroke-width="10"/>`);
      cells.push(`<rect x="${x + 74}" y="${y + 74}" width="108" height="108" fill="none" stroke="#8c9398" stroke-width="8"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#70767a"/>${cells.join("")}
  </svg>`;
}

function hexBlueSvg() {
  const polys = [];
  const r = 36, dx = r * 1.5, dy = r * Math.sqrt(3);
  const cols = ["#1e7496", "#2380a4", "#186482", "#288cb2", "#1c6d8c"];
  for (let c = -1; c <= Math.ceil(1024 / dx) + 1; c++) {
    for (let row = -1; row <= Math.ceil(1024 / dy) + 1; row++) {
      const cx = c * dx, cy = row * dy + (c % 2 ? dy / 2 : 0);
      const pts = [];
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        pts.push(`${(cx + Math.cos(a) * r * 0.89).toFixed(1)},${(cy + Math.sin(a) * r * 0.89).toFixed(1)}`);
      }
      const fill = cols[Math.abs(c * 5 + row * 11) % cols.length];
      polys.push(`<polygon points="${pts.join(" ")}" fill="${fill}"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#cad4d9"/>${polys.join("")}
  </svg>`;
}

function cofferCeilingSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#442416"/>
    <rect x="64" y="64" width="896" height="896" fill="#31190f"/>
    <rect x="86" y="86" width="852" height="852" fill="#f1e8d6"/>
    <rect x="108" y="108" width="808" height="808" fill="none" stroke="#d8ccb4" stroke-width="10"/>
  </svg>`;
}

function grassTurfSvg() {
  const blades = [];
  for (let i = 0; i < 420; i++) {
    const x = (i * 197 + (i % 7) * 31) % 1024;
    const y = (i * 313 + (i % 11) * 23) % 1024;
    const h = 14 + (i % 5) * 5;
    const col = i % 3 === 0 ? "#4e8a2c" : i % 3 === 1 ? "#7fc44e" : "#64a63a";
    blades.push(`<rect x="${x}" y="${y}" width="3" height="${h}" fill="${col}" opacity="0.55"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#5d9e38"/>
    <rect x="0" y="0" width="256" height="1024" fill="#6fb546" opacity="0.72"/>
    <rect x="512" y="0" width="256" height="1024" fill="#6fb546" opacity="0.72"/>
    <g opacity="0.18">
      <rect x="248" y="0" width="16" height="1024" fill="#497d2c"/>
      <rect x="504" y="0" width="16" height="1024" fill="#497d2c"/>
      <rect x="760" y="0" width="16" height="1024" fill="#497d2c"/>
    </g>
    ${blades.join("")}
  </svg>`;
}

function barnRedSvg() {
  const planks = [];
  const cols = ["#8e261f", "#83211b", "#962b23", "#7b1d18", "#902720", "#87231c", "#982d25", "#81201a"];
  const n = 8, step = 1024 / n;
  for (let i = 0; i < n; i++) {
    const x = i * step;
    planks.push(`<rect x="${x}" y="0" width="${step}" height="1024" fill="${cols[i]}"/>`);
    planks.push(`<rect x="${x}" y="0" width="6" height="1024" fill="#3a0d0a" opacity="0.75"/>`);
    planks.push(`<rect x="${x + 6}" y="0" width="3" height="1024" fill="#b44237" opacity="0.22"/>`);
    for (let g = 0; g < 6; g++) {
      const gx = x + 18 + g * 18;
      planks.push(`<line x1="${gx}" y1="0" x2="${gx + ((i + g) % 3) - 1}" y2="1024" stroke="#4f120e" stroke-opacity="0.18" stroke-width="2"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    ${planks.join("")}
  </svg>`;
}

function hayBaleSvg() {
  const straws = [];
  const cols = ["#d6b058", "#c29840", "#e3c36e", "#a87e2d", "#cca34b", "#916b22"];
  for (let i = 0; i < 720; i++) {
    const x1 = (i * 173) % 1024;
    const y1 = (i * 293) % 1024;
    const len = 46 + (i % 7) * 14;
    const ang = ((i * 37) % 100) / 100 * 0.65 - 0.325;
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;
    const w = 3 + (i % 3) * 2;
    const col = cols[i % cols.length];
    straws.push(`<line x1="${x1.toFixed(0)}" y1="${y1.toFixed(0)}" x2="${x2.toFixed(0)}" y2="${y2.toFixed(0)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`);
    if (x2 > 1024) {
      straws.push(`<line x1="${(x1 - 1024).toFixed(0)}" y1="${y1.toFixed(0)}" x2="${(x2 - 1024).toFixed(0)}" y2="${y2.toFixed(0)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#b48a38"/>
    <g opacity="0.22" stroke="#6f4f16" stroke-width="10">
      <line x1="0" y1="256" x2="1024" y2="256"/><line x1="0" y1="768" x2="1024" y2="768"/>
    </g>
    ${straws.join("")}
  </svg>`;
}

function checkerNavySvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#edf1f7"/>
    <rect x="0" y="0" width="512" height="512" fill="#1e3c6e"/>
    <rect x="512" y="512" width="512" height="512" fill="#1e3c6e"/>
    <g stroke="#50627c" stroke-width="6" fill="none">
      <rect x="3" y="3" width="506" height="506"/>
      <rect x="515" y="3" width="506" height="506"/>
      <rect x="3" y="515" width="506" height="506"/>
      <rect x="515" y="515" width="506" height="506"/>
    </g>
    <g stroke="#8fb4ec" stroke-opacity="0.14" stroke-width="6" fill="none">
      <path d="M24 120 Q180 210 490 95"/><path d="M540 610 Q760 720 990 580"/>
    </g>
    <g stroke="#9aa8bc" stroke-opacity="0.22" stroke-width="5" fill="none">
      <path d="M530 140 Q740 240 990 120"/><path d="M40 680 Q260 800 490 660"/>
    </g>
  </svg>`;
}

function hotelBlueSvg() {
  const diamonds = [];
  const step = 128;
  for (let y = 0; y <= 1024; y += step) {
    for (let x = 0; x <= 1024; x += step) {
      diamonds.push(`<polygon points="${x},${y - 44} ${x + 34},${y} ${x},${y + 44} ${x - 34},${y}" fill="none" stroke="#3461b5" stroke-width="4" opacity="0.65"/>`);
      diamonds.push(`<polygon points="${x + 64},${y + 20} ${x + 86},${y + 64} ${x + 64},${y + 108} ${x + 42},${y + 64}" fill="#28509b" opacity="0.45"/>`);
      diamonds.push(`<circle cx="${x}" cy="${y}" r="6" fill="#4f7ed4" opacity="0.55"/>`);
    }
  }
  const stripes = [];
  for (let x = 0; x < 1024; x += 64) {
    stripes.push(`<rect x="${x}" y="0" width="16" height="1024" fill="#18356b" opacity="0.38"/>`);
    stripes.push(`<line x1="${x + 32}" y1="0" x2="${x + 32}" y2="1024" stroke="#4570c4" stroke-opacity="0.22" stroke-width="2"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#1f4488"/>
    ${stripes.join("")}
    ${diamonds.join("")}
  </svg>`;
}

function poolTileSvg() {
  const cells = [];
  const n = 6, step = 1024 / n;
  const tones = ["#f2f7f8", "#ecf3f5", "#f6fafb", "#eef5f7", "#e8f1f4", "#f4f8f9"];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const col = tones[(r * 5 + c * 3) % tones.length];
      cells.push(`<rect x="${c * step + 5}" y="${r * step + 5}" width="${step - 10}" height="${step - 10}" rx="3" fill="${col}"/>`);
      cells.push(`<rect x="${c * step + 10}" y="${r * step + 10}" width="${step - 20}" height="${step - 20}" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="3"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#9fb0b6"/>
    ${cells.join("")}
  </svg>`;
}

function backroomsWallSvg() {
  const motif = [];
  for (let x = 0; x < 1024; x += 128) {
    motif.push(`<rect x="${x}" y="0" width="44" height="1024" fill="#bfb261" opacity="0.45"/>`);
    motif.push(`<line x1="${x + 22}" y1="0" x2="${x + 22}" y2="1024" stroke="#a69848" stroke-width="4" stroke-dasharray="14 14" opacity="0.55"/>`);
    for (let y = 32; y < 1024; y += 128) {
      motif.push(`<path d="M${x + 86} ${y - 22} L${x + 104} ${y} L${x + 86} ${y + 22} L${x + 68} ${y} Z" fill="none" stroke="#a59747" stroke-width="4" opacity="0.5"/>`);
      motif.push(`<line x1="${x + 86}" y1="${y + 22}" x2="${x + 86}" y2="${y + 72}" stroke="#a59747" stroke-width="3" opacity="0.42"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#ccc072"/>
    ${motif.join("")}
    <g fill="#9e9044" opacity="0.16">
      <ellipse cx="220" cy="840" rx="140" ry="60"/>
      <ellipse cx="780" cy="910" rx="180" ry="70"/>
      <ellipse cx="520" cy="240" rx="90" ry="45"/>
    </g>
  </svg>`;
}

function backroomsCarpetSvg() {
  const flecks = [];
  for (let i = 0; i < 1400; i++) {
    const x = (i * 193 + (i % 9) * 17) % 1024;
    const y = (i * 277 + (i % 13) * 19) % 1024;
    const col = i % 3 === 0 ? "#c6bd82" : i % 3 === 1 ? "#dfd7a2" : "#cec58c";
    flecks.push(`<rect x="${x}" y="${y}" width="5" height="3" fill="${col}" opacity="0.6"/>`);
  }
  const ribs = [];
  for (let y = 0; y < 1024; y += 16) {
    ribs.push(`<line x1="0" y1="${y}" x2="1024" y2="${y}" stroke="#c2b87c" stroke-opacity="0.22" stroke-width="2"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#d6ce98"/>
    ${ribs.join("")}
    ${flecks.join("")}
  </svg>`;
}

function sewerBrickSvg() {
  const bricks = [];
  const rows = 12, cols = 6;
  const bh = 1024 / rows, bw = 1024 / cols;
  const tones = ["#5b4330", "#4f3a29", "#654b36", "#473526", "#58412f", "#523d2c"];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + off + 5;
      const y = r * bh + 5;
      const col = tones[(r * 7 + c * 5 + 36) % tones.length];
      bricks.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 10).toFixed(1)}" height="${(bh - 10).toFixed(1)}" rx="4" fill="${col}"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#251e18"/>
    ${bricks.join("")}
    <g fill="#2b3d24" opacity="0.28">
      <ellipse cx="220" cy="880" rx="180" ry="90"/>
      <ellipse cx="780" cy="820" rx="210" ry="110"/>
      <rect x="440" y="0" width="44" height="1024" fill="#1e1914" opacity="0.22"/>
    </g>
  </svg>`;
}

async function heightToNormalAndOrm(albedoBuf, roughnessBase, metalBase, bumpStrength = 2.6) {
  const { data, info } = await sharp(albedoBuf)
    .resize(1024, 1024)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const nor = Buffer.alloc(w * h * 3);
  const orm = Buffer.alloc(w * h * 3);
  const at = (x, y) => data[((y + h) % h) * w + ((x + w) % w)] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * bumpStrength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * bumpStrength;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const k = (y * w + x) * 3;
      nor[k] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nor[k + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nor[k + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      const lum = at(x, y);
      orm[k] = Math.round(Math.min(255, (0.72 + lum * 0.28) * 255)); // AO
      orm[k + 1] = Math.round(
        Math.max(20, Math.min(250, (roughnessBase + (0.5 - lum) * 0.22) * 255)),
      );
      orm[k + 2] = Math.round(metalBase * 255);
    }
  }
  const norBuf = await sharp(nor, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  const ormBuf = await sharp(orm, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  return { norBuf, ormBuf };
}

async function buildArchitecturalTextures() {
  const specs = [
    { finish: "damask_green", svg: damaskSvg("#2c4a16", "#587d22", "#78a42c", false), rough: 0.72, metal: 0, bump: 2.2 },
    { finish: "damask_red", svg: damaskSvg("#4c1215", "#7a1d22", "#9e252c", false), rough: 0.74, metal: 0, bump: 2.2 },
    { finish: "damask_blue", svg: damaskSvg("#355c72", "#4d7c94", "#6698b0", true), rough: 0.76, metal: 0, bump: 2.0 },
    { finish: "checker", svg: checkerSvg(), rough: 0.22, metal: 0, bump: 1.8 },
    { finish: "marble_dot", svg: marbleDotSvg(), rough: 0.2, metal: 0, bump: 1.5 },
    { finish: "tile_emerald", svg: emeraldTileSvg(), rough: 0.18, metal: 0, bump: 3.0 },
    { finish: "tile_kitchen", svg: kitchenTileSvg(), rough: 0.34, metal: 0, bump: 3.2 },
    { finish: "hex_blue", svg: hexBlueSvg(), rough: 0.24, metal: 0, bump: 2.8 },
    { finish: "ceiling_coffer", svg: cofferCeilingSvg(), rough: 0.75, metal: 0, bump: 3.5 },
    { finish: "grass_turf", svg: grassTurfSvg(), rough: 0.84, metal: 0, bump: 1.9 },
    { finish: "barn_red", svg: barnRedSvg(), rough: 0.72, metal: 0, bump: 2.8 },
    { finish: "hay_bale", svg: hayBaleSvg(), rough: 0.92, metal: 0, bump: 3.4 },
    { finish: "checker_navy", svg: checkerNavySvg(), rough: 0.18, metal: 0, bump: 1.6 },
    { finish: "hotel_blue", svg: hotelBlueSvg(), rough: 0.72, metal: 0, bump: 2.0 },
    { finish: "pool_tile", svg: poolTileSvg(), rough: 0.14, metal: 0, bump: 2.8 },
    { finish: "backrooms_wall", svg: backroomsWallSvg(), rough: 0.84, metal: 0, bump: 1.8 },
    { finish: "backrooms_carpet", svg: backroomsCarpetSvg(), rough: 0.94, metal: 0, bump: 1.6 },
    { finish: "sewer_brick", svg: sewerBrickSvg(), rough: 0.76, metal: 0, bump: 3.4 },
  ];
  for (const s of specs) {
    const sentinel = path.join(TEX_OUT, s.finish, "high", "albedo.webp");
    if (await exists(sentinel)) {
      console.log(`  [skip arch] ${s.finish}`);
      continue;
    }
    console.log(`  [synth arch] ${s.finish}`);
    const albPng = await sharp(Buffer.from(s.svg)).resize(2048, 2048).png().toBuffer();
    const { norBuf, ormBuf } = await heightToNormalAndOrm(albPng, s.rough, s.metal, s.bump);
    await writeTieredTexture(s.finish, albPng, norBuf, ormBuf, null);
  }
}

/** Pack a Poly Haven 1K glTF + bin + JPEG textures into one self-contained .glb! */
async function packPolyHavenGlb(name, asset, texSize) {
  const outPath = path.join(MODEL_OUT, `${name}.glb`);
  if (await exists(outPath)) {
    console.log(`  [skip glb] ${name}`);
    return;
  }
  console.log(`  [pack glb] ${name} <- Poly Haven ${asset}`);
  const files = await fetchJson(`https://api.polyhaven.com/files/${asset}`);
  const entry = files.gltf?.["1k"]?.gltf || files.gltf?.["2k"]?.gltf;
  if (!entry?.url) throw new Error(`No gltf entry for ${asset}`);
  const gltf = JSON.parse((await fetchBuf(entry.url)).toString("utf8"));
  const include = entry.include || {};

  // Build unified binary chunk: original buffer(s) first, then compressed textures.
  const chunks = [];
  let offset = 0;
  const pad4 = (buf) => {
    const rem = buf.length % 4;
    return rem ? Buffer.concat([buf, Buffer.alloc(4 - rem)]) : buf;
  };

  // Resolve primary .bin buffers
  const bufferOffsets = [];
  for (const bufDef of gltf.buffers || []) {
    const ref = include[bufDef.uri];
    if (!ref?.url) throw new Error(`Missing bin ${bufDef.uri} for ${asset}`);
    const raw = await fetchBuf(ref.url);
    const padded = pad4(raw);
    bufferOffsets.push({ offset, byteLength: raw.length });
    chunks.push(padded);
    offset += padded.length;
  }
  // Adjust bufferViews pointing to buffers > 0
  gltf.bufferViews = gltf.bufferViews || [];
  for (const bv of gltf.bufferViews) {
    const base = bufferOffsets[bv.buffer ?? 0];
    bv.buffer = 0;
    bv.byteOffset = (bv.byteOffset || 0) + base.offset;
  }

  // Embed every image as compressed JPEG inside the single GLB binary buffer
  for (const img of gltf.images || []) {
    if (!img.uri) continue;
    const ref = include[img.uri];
    if (!ref?.url) continue;
    const raw = await fetchBuf(ref.url);
    const compressed = await sharp(raw)
      .resize(texSize, texSize, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();
    const padded = pad4(compressed);
    const bvIndex = gltf.bufferViews.length;
    gltf.bufferViews.push({
      buffer: 0,
      byteOffset: offset,
      byteLength: compressed.length,
    });
    chunks.push(padded);
    offset += padded.length;
    delete img.uri;
    img.bufferView = bvIndex;
    img.mimeType = "image/jpeg";
  }

  const binChunk = Buffer.concat(chunks);
  gltf.buffers = [{ byteLength: binChunk.length }];

  const jsonRaw = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonChunk = Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]);
  const totalLen = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonChunk.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binChunk.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  await fs.mkdir(MODEL_OUT, { recursive: true });
  await fs.writeFile(outPath, Buffer.concat([header, jsonHdr, jsonChunk, binHdr, binChunk]));
}

async function writeCredits() {
  const texCredits = [
    "All photographic PBR textures in this folder are CC0 1.0 Universal (Public Domain) from Poly Haven (https://polyhaven.com/textures), resized into low (512px), med (1024px) and high (2048px) WebP tiers:",
    ...POLYHAVEN_TEXTURES.map((t) => `- ${t.finish}: https://polyhaven.com/a/${t.asset} (CC0)`),
    "",
    "Architectural vector PBR patterns (damask_green, damask_red, damask_blue, checker, marble_dot, tile_emerald, tile_kitchen, hex_blue, ceiling_coffer, grass_turf, barn_red, hay_bale, checker_navy, hotel_blue, pool_tile, backrooms_wall, backrooms_carpet, sewer_brick) are original project artwork generated by scripts/tron-trong-tranh/build-assets.mjs.",
  ].join("\n");
  await fs.writeFile(path.join(TEX_OUT, "credits.txt"), texCredits + "\n");

  const modelCredits = [
    "All 3D prop GLBs in this folder are CC0 1.0 Universal (Public Domain) from Poly Haven (https://polyhaven.com/models), packed with embedded 512px JPEG PBR maps:",
    ...POLYHAVEN_MODELS.map((m) => `- ${m.name}.glb: https://polyhaven.com/a/${m.asset} (CC0)`),
  ].join("\n");
  await fs.writeFile(path.join(MODEL_OUT, "credits.txt"), modelCredits + "\n");
}

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function checkBudget() {
  const maxBytes = 5 * 1024 * 1024;
  let total = 0;
  let count = 0;
  async function walk(dir) {
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else {
        const st = await fs.stat(full);
        total += st.size;
        count++;
        if (st.size > maxBytes) {
          throw new Error(`Asset exceeds 5 MB limit: ${full} (${(st.size / 1e6).toFixed(2)} MB)`);
        }
      }
    }
  }
  await walk(TEX_OUT);
  await walk(MODEL_OUT);
  console.log(`Budget check OK: ${count} files, total ${(total / (1024 * 1024)).toFixed(2)} MB (all < 5 MB).`);
}

async function main() {
  if (process.argv.includes("--check")) {
    await checkBudget();
    return;
  }
  await buildPolyHavenTextures();
  await buildArchitecturalTextures();
  for (const m of POLYHAVEN_MODELS) {
    await packPolyHavenGlb(m.name, m.asset, m.texSize);
  }
  await writeCredits();
  await checkBudget();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
