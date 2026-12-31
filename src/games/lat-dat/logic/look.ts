import {
  festivalCuts,
  festivalHats,
  festivalTops,
  type FestivalCut,
  type FestivalHat,
  type FestivalTop,
} from "./festival-pieces";

// Character customisation, shared by the lobby picker, the host (validation) and the renderer.
// Original and festival indices stay in place so saved choices keep their meaning; cute items append at the end.
export const BODIES = ["Nam", "Nữ"] as const;
export type BodyBuild = "male" | "female";
export const bodyBuild = (body: number): BodyBuild => (body === 1 ? "female" : "male");

export const SKIN = [
  "#fbe1cf", "#f1be99", "#d2966b", "#945f3e", "#fff0e6", "#ffe0e8", "#f7ebe0",
  "#e5a87e", "#fbe5d6",
] as const;
const DEFAULT_SKIN = 6;

export const HAIR = [
  "#2b2118", "#6b4226", "#c58c4b", "#f1d27a", "#e8e3da", "#ff8fab", "#7cc6fe", "#9b7ede",
  "#32bda4", "#e86639", "#344276", "#1f2230", "#7aca60", "#ffda52", "#ffb6c6",
  "#5a3d31", "#8c5c42", "#b99272", "#f8c8dc", "#2e3144",
] as const;

// 0..22 original, 23..29 festival (main), 30..34 cute pastel/navy.
export const SHIRT = [
  "#ff8fab", "#7cc6fe", "#a8e5af", "#ffd166", "#c3a6ff", "#fdfdfd", "#ff9f68", "#4d5b7c",
  "#166e81", "#ee4856", "#7460d6", "#44c9bf", "#c51f29", "#171b2d", "#ff802e", "#193e79",
  "#9f2146", "#ab6a3e", "#829d7d", "#913c32", "#30597b", "#60367b", "#654436",
  "#00ae60", "#ffca16", "#00c7cf", "#557248", "#df3a77", "#904839", "#71d5fa",
  "#f9b4c4", "#2a3b5c", "#f7efe1", "#b7d8f7", "#d7c2f5",
] as const;

// 0..18 original, 19..24 festival (main), 25..28 cute skirt/jogger shades.
export const PANTS = [
  "#4d5b7c", "#8fb8de", "#6b4f3f", "#2d3142", "#b8e0d2", "#f4a261", "#e9edc9", "#612957",
  "#26565e", "#c15a3b", "#5955a4", "#1b1c2e", "#fb832f", "#f5f3f2", "#203951", "#f9b532",
  "#603877", "#534738", "#232928",
  "#557248", "#df3a77", "#be232c", "#82d5ff", "#eba3bb", "#422b66",
  "#2c3550", "#383a4d", "#f3b0c3", "#8b6450",
] as const;

const haircuts = ["Trọc", "Layer Hàn", "Búi cao", "Xoăn bồng", "Mái 7/3", "Hai chùm", "Vuốt pompadour", "Búi đôi", "Wolf-cut"] as const;
const metaHaircuts = ["Đuôi ngựa", "Mái bay", "Tóc dài mượt", "Sóng nước", "Vuốt ngược", "Bob mái bằng"] as const;
const faces = ["Vui", "Tròn mắt", "Tinh nghịch", "Ngái ngủ", "Mắt to", "Cười tươi"] as const;
const cuteFaces = ["Long lánh", "Mèo con", "Ngầu lòi", "Dịu dàng"] as const;
export const NOSES = ["Mũi nút", "Mũi cao", "Mũi bè", "Mũi dài", "Mũi tối giản"] as const;
export const MINIMAL_NOSE = NOSES.indexOf("Mũi tối giản");
const hats = ["Không", "Mũ len", "Nón lá", "Vương miện", "Mũ tai bèo", "Tai gấu", "Tai mèo", "Mầm cây"] as const;
const tops = ["Áo thun", "Quần yếm", "Khăn quàng", "Áo khoác", "Áo sọc", "Áo bóng chày"] as const;

// Append to this list so existing saves keep their hat and shirt IDs.
export const costumes = [
  { id: "captain", hat: "Nón thuyền trưởng", top: "Áo đô đốc" },
  { id: "diver", hat: "Kính lặn", top: "Bộ lặn" },
  { id: "chef", hat: "Mũ đầu bếp", top: "Tạp dề" },
  { id: "moon", hat: "Khăn trăng", top: "Võ phục" },
  { id: "fox", hat: "Tai cáo", top: "Khăn lửa" },
  { id: "lotus", hat: "Hoa sen", top: "Áo cánh sen" },
  { id: "bunny", hat: "Tai thỏ máy", top: "Giáp điện" },
  { id: "school", hat: "Bê rê sao", top: "Đồng phục" },
] as const;
export type Costume = (typeof costumes)[number]["id"];
// Each piece can be picked independently. The original saved IDs stay at the front of each list.
export const animeParts = [
  { id: "luffy", hair: "Mái rủ", face: "Cười hải tặc", top: "Ghi lê mở" },
  { id: "zoro", hair: "Cắt gọn", face: "Kiếm sĩ", top: "Đai kiếm sĩ" },
  { id: "sanji", hair: "Mái bồng", face: "Mày xoắn", top: "Vest hai hàng" },
  { id: "naruto", hair: "Sóng nhẹ", face: "Má mèo", top: "Khoác cổ lông" },
  { id: "sasuke", hair: "Rẽ ngôi", face: "Lạnh lùng", top: "Áo cổ cao" },
  { id: "sakura", hair: "Bob cụp", face: "Mắt ngọc", top: "Áo xẻ tà" },
] as const;
export type AnimeStyle = (typeof animeParts)[number]["id"];
const accessories = [
  { id: "straw", name: "Mũ rơm" },
  { id: "gold", name: "Khuyên vàng" },
  { id: "leaf", name: "Băng Làng Lá" },
  { id: "ribbon", name: "Băng cài tóc" },
] as const;
export type AnimeGear = (typeof accessories)[number]["id"];
const salon = [
  "Side part 6/4", "Undercut rẽ ngôi 6/4", "Undercut vuốt dựng", "Xoăn sóng ngắn", "Tóc xù tròn",
  "Buzz cut", "Mullet", "Tết đôi", "Búi thấp", "French crop", "Layer mai dài", "Mái xéo dài",
  "Bob tỉa đuôi", "Tóc bồng ngắn",
] as const;
const cuteHaircuts = [
  "Two-block Hàn", "Tóc xù cute", "Vuốt năng động",
  "Hai chùm nơ", "Búi Na Tra", "Mái thưa công chúa", "Tết bím dài",
] as const;
export type CuteHair = (typeof cuteHaircuts)[number];

const extraHats = [
  "Lưỡi trai", "Lưỡi trai ngược", "Cao bồi", "Mũ ảo thuật", "Mũ trưởng tàu",
  "Mũ bảo hộ", "Nơ đỏ", "Tai thỏ", "Mũ cao bồi trắng", "Khăn kính xạ thủ",
] as const;
export const GLASSES = ["Không kính", "Gọng tròn", "Gọng vuông", "Kính râm", "Kính tim", "Mắt mèo", "Kính phi công", "Kính sao", "Kính một mắt"] as const;

const SALON_START = haircuts.length + animeParts.length + metaHaircuts.length;
const CUTE_HAIR_START = SALON_START + salon.length;
const EXTRA_HAT_START = hats.length + costumes.length + accessories.length;
const originalHats = [...hats, ...costumes.map(c => c.hat), ...accessories.map(a => a.name), ...extraHats];

export const HAIR_STYLES = [...haircuts, ...animeParts.map(p => p.hair), ...metaHaircuts, ...salon, ...cuteHaircuts] as const;
export const FACES = [...faces, ...animeParts.map(p => p.face), "Mắt biển", "Vệt đỏ", "Cười xạ thủ", ...cuteFaces] as const;
export const HATS = [...originalHats, ...festivalHats.map(([, name]) => name)] as const;

export type SalonStyle = (typeof salon)[number];
export type ExtraHat = (typeof extraHats)[number];
export const salonStyle = (index: number): SalonStyle | undefined =>
  index >= SALON_START && index < CUTE_HAIR_START ? salon[index - SALON_START] : undefined;
export const cuteHair = (index: number): CuteHair | undefined =>
  index >= CUTE_HAIR_START ? cuteHaircuts[index - CUTE_HAIR_START] : undefined;
export const extraHat = (index: number): ExtraHat | undefined =>
  index >= EXTRA_HAT_START && index < originalHats.length ? extraHats[index - EXTRA_HAT_START] : undefined;
export const festivalHat = (index: number): FestivalHat | undefined =>
  index >= originalHats.length ? festivalHats[index - originalHats.length]?.[0] : undefined;

const classicTops = [...tops, ...costumes.map(c => c.top), ...animeParts.map(p => p.top)];
const adventureTops = [
  ["scarf", "Áo trinh sát khăn đỏ"], ["cape", "Áo choàng trinh sát"], ["scout", "Áo trinh sát"],
  ["flame", "Áo choàng viền lửa"], ["senju", "Giáp đỏ Senju"], ["frost", "Giáp xanh cổ lông"],
  ["war", "Giáp đỏ chiến trận"], ["sling", "Yếm xạ thủ"], ["sailor", "Áo thủy thủ"], ["winter", "Áo khoác tuyết"],
] as const;
export type AdventureTop = (typeof adventureTops)[number][0];

const cuteTops = [
  ["sailorBow", "Thủy thủ nơ"],
  ["bunnyHoodie", "Hoodie tai thỏ"],
  ["cardigan", "Cardigan học sinh"],
  ["princess", "Đầm công chúa"],
  ["varsity", "Varsity bóng chày"],
  ["vestShirt", "Gile sơ mi"],
  ["streetHoodie", "Hoodie phố"],
] as const;
export type CuteTop = (typeof cuteTops)[number][0];

export const NO_SHIRT = classicTops.length;
const originalTops = [...classicTops, "Không mặc áo", ...adventureTops.map(([, name]) => name)];
const CUTE_TOP_START = originalTops.length + festivalTops.length;
export const OUTFITS = [
  ...originalTops,
  ...festivalTops.map(([, name]) => name),
  ...cuteTops.map(([, name]) => name),
] as const;
export const adventureTop = (index: number): AdventureTop | undefined =>
  index > NO_SHIRT && index < originalTops.length ? adventureTops[index - NO_SHIRT - 1]?.[0] : undefined;
export const festivalTop = (index: number): FestivalTop | undefined =>
  index >= originalTops.length && index < CUTE_TOP_START ? festivalTops[index - originalTops.length]?.[0] : undefined;
export const cuteTop = (index: number): CuteTop | undefined =>
  index >= CUTE_TOP_START ? cuteTops[index - CUTE_TOP_START]?.[0] : undefined;
export const bareShoulders = (outfit: number) =>
  outfit === NO_SHIRT || animeTop(outfit) === "luffy" || adventureTop(outfit) === "sling";

export const animeHair = (index: number): AnimeStyle | undefined =>
  index >= haircuts.length && index < haircuts.length + animeParts.length
    ? animeParts[index - haircuts.length]?.id
    : undefined;
export const animeFace = (index: number): AnimeStyle | undefined =>
  index >= faces.length && index < faces.length + animeParts.length
    ? animeParts[index - faces.length]?.id
    : undefined;
export const animeTop = (index: number): AnimeStyle | undefined =>
  index >= tops.length + costumes.length && index < classicTops.length
    ? animeParts[index - tops.length - costumes.length]?.id
    : undefined;
export const animeGear = (index: number): AnimeGear | undefined =>
  index >= hats.length + costumes.length && index < EXTRA_HAT_START
    ? accessories[index - hats.length - costumes.length]?.id
    : undefined;
export const hatTheme = (index: number): Costume | undefined =>
  index >= hats.length && index < hats.length + costumes.length
    ? costumes[index - hats.length]?.id
    : undefined;
export const shirtTheme = (index: number): Costume | undefined =>
  index >= tops.length && index < tops.length + costumes.length
    ? costumes[index - tops.length]?.id
    : undefined;

const classicCuts = ["Quần dài", "Bốt cao", "Quần đùi", "Quần võ", "Giáp gối", "Lửng gấu lật", "Quần tây", "Quần ninja", "Quần lửng ninja", "Quần ôm"] as const;
const adventureCuts = [
  ["harness", "Quần đai trinh sát"], ["straps", "Quần quấn băng"], ["sash", "Quần lửng thắt khăn"],
  ["chart", "Váy hoa tiêu"], ["fringe", "Váy tua rua"],
] as const;
export type AdventureCut = (typeof adventureCuts)[number][0];

const cuteCuts = [
  ["pleated", "Váy xếp ly"],
  ["ruffleSkirt", "Váy xòe công chúa"],
  ["sportShorts", "Quần short năng động"],
  ["jogger", "Quần jogger sneaker"],
] as const;
export type CuteCut = (typeof cuteCuts)[number][0];

export const NO_PANTS = classicCuts.length;
const originalCuts = [...classicCuts, "Không mặc quần", ...adventureCuts.map(([, name]) => name)];
const CUTE_CUT_START = originalCuts.length + festivalCuts.length;
export const CUTS = [
  ...originalCuts,
  ...festivalCuts.map(([, name]) => name),
  ...cuteCuts.map(([, name]) => name),
] as const;
export const adventureCut = (index: number): AdventureCut | undefined =>
  index > NO_PANTS && index < originalCuts.length ? adventureCuts[index - NO_PANTS - 1]?.[0] : undefined;
export const festivalCut = (index: number): FestivalCut | undefined =>
  index >= originalCuts.length && index < CUTE_CUT_START ? festivalCuts[index - originalCuts.length]?.[0] : undefined;
export const cuteCut = (index: number): CuteCut | undefined =>
  index >= CUTE_CUT_START ? cuteCuts[index - CUTE_CUT_START]?.[0] : undefined;

export type Look = {
  skin: number;
  hair: number;
  shirt: number;
  pants: number;
  style: number;
  face: number;
  hat: number;
  outfit: number;
  nose: number;
  cut: number;
  glasses: number;
  body: number;
};

const LIMITS: Record<keyof Look, number> = {
  skin: SKIN.length,
  hair: HAIR.length,
  shirt: SHIRT.length,
  pants: PANTS.length,
  style: HAIR_STYLES.length,
  face: FACES.length,
  hat: HATS.length,
  outfit: OUTFITS.length,
  nose: NOSES.length,
  cut: CUTS.length,
  glasses: GLASSES.length,
  body: BODIES.length,
};
const KEYS = Object.keys(LIMITS) as (keyof Look)[];
/** Keys added after the first release: a saved look or an older client may leave them out. */
const OPTIONAL: readonly (keyof Look)[] = ["face", "hat", "outfit", "nose", "cut", "glasses", "body"];

export const defaultLook = (seat = 0): Look => ({
  skin: DEFAULT_SKIN,
  hair: 1,
  shirt: seat % SHIRT.length,
  pants: 1,
  style: 0,
  face: 0,
  hat: 0,
  outfit: 0,
  nose: 0,
  cut: 0,
  glasses: 0,
  body: 0,
});

export function parseLook(raw: unknown): Look | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const look = {} as Look;
  for (const key of KEYS) {
    const n = value[key] === undefined && OPTIONAL.includes(key) ? 0 : value[key];
    if (!Number.isInteger(n) || (n as number) < 0 || (n as number) >= LIMITS[key]) return null;
    look[key] = n as number;
  }
  return look;
}

export function lookColors(look: Look) {
  return { skin: SKIN[look.skin], hair: HAIR[look.hair], shirt: SHIRT[look.shirt], pants: PANTS[look.pants], style: look.style };
}
