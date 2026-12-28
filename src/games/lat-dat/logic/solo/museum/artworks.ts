import { FLOOR2_Y } from "../maps/museum-heights";
/** 16-color museum palette shared by reference paintings, the 2D forgery canvas, and 3D wall textures. */
export const ART_PALETTE = [
  "#181d2b", // 0: deep midnight / outline
  "#f7f2e4", // 1: canvas cream
  "#d94436", // 2: crimson red
  "#f08c2e", // 3: warm orange
  "#f7cd46", // 4: gold yellow
  "#47a65c", // 5: emerald green
  "#2f6fb8", // 6: royal blue
  "#1d3b6b", // 7: deep indigo
  "#7b50a8", // 8: royal purple
  "#e689a3", // 9: soft rose
  "#f2c6a0", // a: warm peach / skin
  "#8f5633", // b: warm umber / wood
  "#543422", // c: dark espresso
  "#59c3d8", // d: sky cyan
  "#9aa8b8", // e: silver stone
  "#c6e377", // f: sunlit olive
] as const;

export const ART_SIZE = 16;
export const ART_PIXELS = ART_SIZE * ART_SIZE;
const HEX = "0123456789abcdef";

function encodeGrid(rows: readonly string[]): string {
  const out = rows.join("");
  if (out.length !== ART_PIXELS) {
    throw new Error(`Expected ${ART_PIXELS} artwork pixels, got ${out.length}`);
  }
  return out;
}

export type ArtworkSpec = {
  id: number;
  title: string;
  value: number;
  kind: "painting" | "artifact";
  /** World center of the painting frame or pedestal display. */
  at: readonly [number, number, number];
  /** Direction the artwork faces (radians around +Y; 0 faces +Z). */
  facing: number;
  /** 3D floor point [x, y, z] where NPCs and Thieves stand to admire or steal it (supports 2 floors!). */
  viewAt: readonly [number, number, number];
  /** Short room label for navigation and UI. */
  room: string;
  /** 256-char hex string (16x16 palette indices) of the original masterpiece. */
  reference: string;
};

// 8 whimsical 16x16 masterpieces recognizable at a glance on 3D museum walls & 2D drawing canvas.
const MONA = encodeGrid([
  "7777777777777777",
  "7777555555557777",
  "77755cccccc55777",
  "7755ccaaaaccc577",
  "775ccaaaaaaacc77",
  "775ca0aaaa0aac77",
  "775caaaaaaaaac77",
  "775caa9aa9aaac77",
  "7755caaccaca5577",
  "77555caaaac55577",
  "7755cc0000cc5577",
  "7750000aa0000577",
  "7700000000000077",
  "770000aaaa000077",
  "7700000000000077",
  "7770000000000777",
]);

const STARRY = encodeGrid([
  "7777744777777447",
  "7774444477774447",
  "7666744766d67777",
  "66dd6676dd6dd677",
  "6d66dd6d6666d677",
  "766666d664466677",
  "776dd6664446dd67",
  "76d66d66646d6667",
  "7666666666666677",
  "7700777777777777",
  "7000777777776677",
  "7000077766665567",
  "7000077655555556",
  "7000006554552555",
  "0000000000000000",
  "0000000000000000",
]);

const SCREAM = encodeGrid([
  "2222333333222222",
  "3333444444333333",
  "2233334433332222",
  "6663333333366666",
  "76666aaaa6666777",
  "7766a1aa1a667777",
  "7766a0aa0a667777",
  "776aa0aa0aa67777",
  "776aaa00aaa67777",
  "766aa0000aa66777",
  "6666aa00aa666b77",
  "66666aaaa666bb77",
  "b6660000006bbb77",
  "bb60000000bbbb77",
  "bbb000000bbbbb77",
  "bbbb0000bbbbbb77",
]);

const WAVE = encodeGrid([
  "1111111111111111",
  "1111111111111111",
  "1111111111111111",
  "1111111111111111",
  "1111111111111111",
  "1111666111111111",
  "1116611611111111",
  "1166d11111111111",
  "166dd61111111111",
  "16d7766111111111",
  "66777d6611111111",
  "6777dd7661116111",
  "777ddd7766161611",
  "77d666d777666661",
  "7766776677777766",
  "7777777777777777",
]);

const SUNFLOWERS = encodeGrid([
  "dddddddddddddddd",
  "dddddd444ddddddd",
  "ddddd44c44dddddd",
  "dd44d4ccc4d44ddd",
  "d44c444c444c44dd",
  "dd444dd5dd444ddd",
  "dddd5dd5dd5ddddd",
  "dddd55d5d55ddddd",
  "ddddd55555dddddd",
  "dddddd555ddddddd",
  "ddddd33333dddddd",
  "dddd3334333ddddd",
  "dddd3333333ddddd",
  "ddddd33333dddddd",
  "bbbbb33333bbbbbb",
  "cccccccccccccccc",
]);

const PEARL = encodeGrid([
  "0000000000000000",
  "0000066666000000",
  "000066ddd6600000",
  "00066dd44d660000",
  "00066aaaa6644000",
  "0006aa0a0aa44000",
  "0006aaaaaa640000",
  "0000aa9aaa640000",
  "0000aaaa1a600000",
  "00000aaa10000000",
  "0000033330000000",
  "0000333333000000",
  "0003333333300000",
  "000333b333300000",
  "00333bbb33330000",
  "0033333333330000",
]);

const ROYAL_VASE = encodeGrid([
  "1111111111111111",
  "1111166666611111",
  "1111116446111111",
  "1111116666111111",
  "1111161111611111",
  "1111616446161111",
  "1116161661616111",
  "1116166446616111",
  "1116116666116111",
  "1111611661161111",
  "1111166666611111",
  "1111116446111111",
  "1111166666611111",
  "1111cccccccc1111",
  "111bbbbbbbbbb111",
  "111bbbbbbbbbb111",
]);

const CROWN = encodeGrid([
  "8888888888888888",
  "8888888488888888",
  "8888884448888888",
  "8848884248884888",
  "8844844444844888",
  "8844444444444888",
  "8842444d44424888",
  "8844444444444888",
  "8833333333333888",
  "8844d44244d44888",
  "8833333333333888",
  "8822222222222888",
  "8222222222222288",
  "8222222222222288",
  "88bbbbbbbbbbbb88",
  "88cccccccccccc88",
]);

const JAPANESE_GARDEN = encodeGrid([
  "dddddddddddddddd",
  "dd999ddddddd99dd",
  "d99999ddddd9999d",
  "dd9999ddddd9999d",
  "dddb9dddddddb9dd",
  "dddbddddddddbddd",
  "555b55555555b555",
  "5555552222555555",
  "5555222222225555",
  "6666226666226666",
  "66dd66dd66dd6666",
  "6666666666666666",
  "666dd66666dd6666",
  "5566666666666655",
  "5555666666665555",
  "5555555555555555",
]);

const GOLDEN_SHIP = encodeGrid([
  "dddddddd444ddddd",
  "ddddddd44444dddd",
  "ddddddddd44ddddd",
  "ddddddd11ddddddd",
  "dddddd1111dddddd",
  "ddddd111111ddddd",
  "dddd11111111dddd",
  "dddd11111111dddd",
  "dddddddccddddddd",
  "ddbbbbbbbbbbbbdd",
  "dddccccccccccddd",
  "6666666666666666",
  "66dd666dd666dd66",
  "7766667766667766",
  "7777667777667777",
  "7777777777777777",
]);

const GOLDEN_CAT = encodeGrid([
  "0000000000000000",
  "0000400000040000",
  "0000440000440000",
  "0000444444440000",
  "0000404444040000",
  "0000444224440000",
  "0000044444400000",
  "0000022222200000",
  "0000044444400000",
  "0000444444440000",
  "0000444444440000",
  "0000444444440000",
  "0000440440440000",
  "0000440440440000",
  "000bbbbbbbbbb000",
  "00cccccccccccc00",
]);

const RUBY_CHALICE = encodeGrid([
  "7777777777777777",
  "7777444444447777",
  "7777422222247777",
  "7777442222447777",
  "7777744444477777",
  "7777774444777777",
  "7777777447777777",
  "7777777447777777",
  "7777774224777777",
  "7777777447777777",
  "7777777447777777",
  "7777744444477777",
  "7777444444447777",
  "777bbbbbbbbbb777",
  "77cccccccccccc77",
  "7777777777777777",
]);

export const ARTWORKS: readonly ArtworkSpec[] = [
  // Tầng 1 — Phòng Cổ Điển Tây Bắc
  { id: 0, title: "Mona Lật Đật", value: 18000, kind: "painting", room: "Tầng 1 · Phòng Cổ Điển", at: [-17.55, 2.25, -4.8], facing: Math.PI / 2, viewAt: [-15.1, 0, -4.8], reference: MONA },
  // Tầng 2 — Ban Công Thiên Văn Bắc
  { id: 1, title: "Đêm Đầy Sao", value: 22000, kind: "painting", room: "Tầng 2 · Ban Công Thiên Văn", at: [0, FLOOR2_Y + 2.25, -13.55], facing: 0, viewAt: [0, FLOOR2_Y, -11.2], reference: STARRY },
  // Tầng 1 — Thư Viện Đông Bắc
  { id: 2, title: "Tiếng Thét Hoàng Hôn", value: 20000, kind: "painting", room: "Tầng 1 · Thư Viện Đông", at: [17.55, 2.25, -8.2], facing: -Math.PI / 2, viewAt: [15.1, 0, -8.2], reference: SCREAM },
  // Tầng 1 — Phòng Phương Đông (Đông Nam)
  { id: 3, title: "Sóng Lừng Phú Sĩ", value: 19000, kind: "painting", room: "Tầng 1 · Phòng Phương Đông", at: [17.55, 2.25, 5.8], facing: -Math.PI / 2, viewAt: [15.1, 0, 5.8], reference: WAVE },
  // Tầng 2 — Phòng Hoàng Gia Tây
  { id: 4, title: "Hoa Hướng Dương", value: 16000, kind: "painting", room: "Tầng 2 · Phòng Tây", at: [-17.55, FLOOR2_Y + 2.25, 3.6], facing: Math.PI / 2, viewAt: [-15.1, FLOOR2_Y, 3.6], reference: SUNFLOWERS },
  // Tầng 2 — Phòng Châu Âu Đông
  { id: 5, title: "Thiếu Nữ Khuyên Tai", value: 21000, kind: "painting", room: "Tầng 2 · Phòng Đông", at: [17.55, FLOOR2_Y + 2.25, 3.6], facing: -Math.PI / 2, viewAt: [15.1, FLOOR2_Y, 3.6], reference: PEARL },
  // Tầng 1 — Đại Sảnh Trung Tâm (Cổ vật 3D biến mất khi trộm)
  { id: 6, title: "Bình Sứ Hoàng Gia", value: 25000, kind: "artifact", room: "Tầng 1 · Đại Sảnh", at: [-2.8, 2.0, 4.4], facing: 0, viewAt: [-2.8, 0, 6.6], reference: ROYAL_VASE },
  { id: 7, title: "Vương Miện Hoàng Kim", value: 30000, kind: "artifact", room: "Tầng 1 · Đại Sảnh", at: [2.8, 2.0, 4.4], facing: 0, viewAt: [2.8, 0, 6.6], reference: CROWN },
  // Tầng 1 — Sảnh Điêu Khắc Bắc (Cổ vật 3D biến mất khi trộm)
  { id: 8, title: "Tượng Mèo Vàng", value: 28000, kind: "artifact", room: "Tầng 1 · Sảnh Điêu Khắc", at: [0, 2.0, -13.4], facing: 0, viewAt: [0, 0, -11.2], reference: GOLDEN_CAT },
  // Tầng 2 — Cầu Châu Báu Nam (Cổ vật 3D biến mất khi trộm)
  { id: 9, title: "Chén Thánh Hồng Ngọc", value: 27000, kind: "artifact", room: "Tầng 2 · Cầu Châu Báu Nam", at: [0, FLOOR2_Y + 2, 14.4], facing: Math.PI, viewAt: [0, FLOOR2_Y, 12.2], reference: RUBY_CHALICE },
  // Tầng 2 — Phòng Đông Bắc & Phòng Tây Bắc (2 bức tranh mới!)
  { id: 10, title: "Vườn Hoa Nhật Bản", value: 23000, kind: "painting", room: "Tầng 2 · Phòng Đông Bắc", at: [17.55, FLOOR2_Y + 2.25, -9.2], facing: -Math.PI / 2, viewAt: [15.1, FLOOR2_Y, -9.2], reference: JAPANESE_GARDEN },
  { id: 11, title: "Thuyền Buồm Vàng", value: 24000, kind: "painting", room: "Tầng 2 · Phòng Tây Bắc", at: [-17.55, FLOOR2_Y + 2.25, -9.2], facing: Math.PI / 2, viewAt: [-15.1, FLOOR2_Y, -9.2], reference: GOLDEN_SHIP },
];

export function isValidPixels(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length !== ART_PIXELS) return false;
  for (let i = 0; i < raw.length; i++) {
    if (!HEX.includes(raw[i])) return false;
  }
  return true;
}

export function paletteIndex(ch: string): number {
  const i = HEX.indexOf(ch);
  return i >= 0 ? i : 1;
}

/** Balance prominent colours against small details and compare contours in both axes. */
export function computeSimilarity(reference: string, drawn: string): number {
  if (!isValidPixels(reference) || !isValidPixels(drawn)) return 0;
  const counts = new Uint16Array(ART_PALETTE.length);
  const matches = new Uint16Array(counts.length);
  const painted = new Uint16Array(counts.length);
  let edges = 0, drawnEdges = 0, aligned = 0;
  function compareEdge(i: number, j: number) {
    const expected = reference[i] !== reference[j];
    const actual = drawn[i] !== drawn[j];
    if (expected) edges++;
    if (actual) drawnEdges++;
    if (expected && actual) aligned++;
  }
  for (let i = 0; i < ART_PIXELS; i++) {
    const a = paletteIndex(reference[i]), b = paletteIndex(drawn[i]);
    counts[a]++;
    painted[b]++;
    if (a === b) matches[a]++;
    if (i % ART_SIZE) compareEdge(i, i - 1);
    if (i >= ART_SIZE) compareEdge(i, i - ART_SIZE);
  }
  if (!drawnEdges) return 0;
  let weight = 0, colour = 0;
  for (let i = 0; i < counts.length; i++) {
    if (!counts[i]) continue;
    const w = Math.sqrt(counts[i]);
    weight += w;
    colour += w * (2 * matches[i]) / (counts[i] + painted[i]);
  }
  // A token dot on an otherwise solid fill must not restore the background score.
  const detail = Math.min(1, (ART_PIXELS - Math.max(...painted)) / 36);
  return Math.round(detail * colour / weight * (75 + 25 * (2 * aligned) / (edges + drawnEdges)));
}

/** Dominant non-canvas paint color on the thief's forgery (used for glowing UV footprints!). */
export function dominantPaintColor(drawn: string): number {
  const counts = new Int32Array(ART_PALETTE.length);
  for (let i = 0; i < drawn.length; i++) {
    const idx = paletteIndex(drawn[i]);
    if (idx !== 1) counts[idx]++;
  }
  let best = 2;
  let bestCount = -1;
  for (let i = 0; i < counts.length; i++) {
    if (i !== 1 && counts[i] > bestCount) {
      bestCount = counts[i];
      best = i;
    }
  }
  return best;
}
