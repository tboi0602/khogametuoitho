import { festivalHats, festivalTops, festivalCuts, type FestivalHat, type FestivalTop, type FestivalCut } from "./festival-pieces";

// Character customisation, shared by the lobby picker, the host (validation) and the renderer.
// The last skin, a plain cream, is the default "blank doll" look; it is appended so saved choices keep their meaning.
export const SKIN = ["#f6d7c3", "#eab48f", "#c98d63", "#8d5a3b", "#fbe7dc", "#ffd6e0", "#f1e9de"] as const;
export const HAIR = ["#2b2118", "#6b4226", "#c58c4b", "#f1d27a", "#e8e3da", "#ff8fab", "#7cc6fe", "#9b7ede", "#32bda4", "#e86639", "#344276", "#171926", "#7aca60", "#ffda52", "#ffb6c6"] as const;
export const SHIRT = ["#ff8fab", "#7cc6fe", "#a8e5af", "#ffd166", "#c3a6ff", "#fdfdfd", "#ff9f68", "#4d5b7c", "#166e81", "#ee4856", "#7460d6", "#44c9bf", "#c51f29", "#171b2d", "#ff802e", "#193e79", "#9f2146", "#ab6a3e", "#829d7d", "#913c32", "#30597b", "#60367b", "#654436", "#00ae60", "#ffca16", "#00c7cf", "#557248", "#df3a77", "#904839", "#71d5fa"] as const;
export const PANTS = ["#4d5b7c", "#8fb8de", "#6b4f3f", "#2d3142", "#b8e0d2", "#f4a261", "#e9edc9", "#612957", "#26565e", "#c15a3b", "#5955a4", "#1b1c2e", "#fb832f", "#f5f3f2", "#203951", "#f9b532", "#603877", "#534738", "#232928", "#557248", "#df3a77", "#be232c", "#82d5ff", "#eba3bb", "#422b66"] as const;
const haircuts = ["Trọc", "Layer Hàn", "Búi cao", "Xoăn bồng", "Mái 7/3", "Hai chùm", "Vuốt pompadour", "Búi đôi", "Wolf-cut"] as const;
const metaHaircuts = ["Đuôi ngựa", "Mái bay", "Tóc dài mượt", "Sóng nước", "Vuốt ngược", "Bob mái bằng"] as const;
const faces = ["Vui", "Tròn mắt", "Tinh nghịch", "Ngái ngủ", "Mắt to", "Cười tươi"] as const;
export const NOSES = ["Mũi nút", "Mũi cao", "Mũi bè", "Mũi dài"] as const;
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
const salon = ["Side part 6/4", "Undercut rẽ ngôi 6/4", "Undercut vuốt dựng", "Xoăn sóng ngắn", "Tóc xù tròn", "Buzz cut", "Mullet", "Tết đôi", "Búi thấp", "French crop", "Layer mai dài", "Mái xéo dài", "Bob tỉa đuôi", "Tóc bồng ngắn"] as const;
const extraHats = ["Lưỡi trai", "Lưỡi trai ngược", "Cao bồi", "Mũ ảo thuật", "Mũ trưởng tàu", "Mũ bảo hộ", "Nơ đỏ", "Tai thỏ", "Mũ cao bồi trắng", "Khăn kính xạ thủ"] as const;
export const GLASSES = ["Không kính", "Gọng tròn", "Gọng vuông", "Kính râm", "Kính tim", "Mắt mèo", "Kính phi công", "Kính sao", "Kính một mắt"] as const;
export const HAIR_STYLES = [...haircuts, ...animeParts.map(p => p.hair), ...metaHaircuts, ...salon];
export const FACES = [...faces, ...animeParts.map(p => p.face), "Mắt biển", "Vệt đỏ", "Cười xạ thủ"];
const originalHats = [...hats, ...costumes.map(c => c.hat), ...accessories.map(a => a.name), ...extraHats];
export const HATS = [...originalHats, ...festivalHats.map(([, name]) => name)];
export const festivalHat = (index: number): FestivalHat | undefined => festivalHats[index - originalHats.length]?.[0];
export const salonStyle = (index: number) => salon[index - (HAIR_STYLES.length - salon.length)];
export const extraHat = (index: number) => extraHats[index - (originalHats.length - extraHats.length)];
const classicTops = [...tops, ...costumes.map(c => c.top), ...animeParts.map(p => p.top)];
const adventureTops = [
  ["scarf", "Áo trinh sát khăn đỏ"], ["cape", "Áo choàng trinh sát"], ["scout", "Áo trinh sát"],
  ["flame", "Áo choàng viền lửa"], ["senju", "Giáp đỏ Senju"], ["frost", "Giáp xanh cổ lông"],
  ["war", "Giáp đỏ chiến trận"], ["sling", "Yếm xạ thủ"], ["sailor", "Áo thủy thủ"], ["winter", "Áo khoác tuyết"],
] as const;
export type AdventureTop = (typeof adventureTops)[number][0];
export const NO_SHIRT = classicTops.length;
const originalTops = [...classicTops, "Không mặc áo", ...adventureTops.map(([, name]) => name)];
export const OUTFITS = [...originalTops, ...festivalTops.map(([, name]) => name)];
export const festivalTop = (index: number): FestivalTop | undefined => festivalTops[index - originalTops.length]?.[0];
export const adventureTop = (index: number): AdventureTop | undefined => adventureTops[index - NO_SHIRT - 1]?.[0];
export const bareShoulders = (outfit: number) =>
  outfit === NO_SHIRT || animeTop(outfit) === "luffy" || adventureTop(outfit) === "sling";
export const animeHair = (index: number): AnimeStyle | undefined =>
  index >= haircuts.length && index < haircuts.length + animeParts.length
    ? animeParts[index - haircuts.length]?.id
    : undefined;
export const animeFace = (index: number): AnimeStyle | undefined => animeParts[index - faces.length]?.id;
export const animeTop = (index: number): AnimeStyle | undefined => animeParts[index - tops.length - costumes.length]?.id;
export const animeGear = (index: number): AnimeGear | undefined => accessories[index - hats.length - costumes.length]?.id;
export const hatTheme = (index: number): Costume | undefined => costumes[index - hats.length]?.id;
export const shirtTheme = (index: number): Costume | undefined => costumes[index - tops.length]?.id;
const classicCuts = ["Quần dài", "Bốt cao", "Quần đùi", "Quần võ", "Giáp gối", "Lửng gấu lật", "Quần tây", "Quần ninja", "Quần lửng ninja", "Quần ôm"] as const;
const adventureCuts = [
  ["harness", "Quần đai trinh sát"], ["straps", "Quần quấn băng"], ["sash", "Quần lửng thắt khăn"],
  ["chart", "Váy hoa tiêu"], ["fringe", "Váy tua rua"],
] as const;
export type AdventureCut = (typeof adventureCuts)[number][0];
export const NO_PANTS = classicCuts.length;
const originalCuts = [...classicCuts, "Không mặc quần", ...adventureCuts.map(([, name]) => name)];
export const CUTS = [...originalCuts, ...festivalCuts.map(([, name]) => name)];
export const festivalCut = (index: number): FestivalCut | undefined => festivalCuts[index - originalCuts.length]?.[0];
export const adventureCut = (index: number): AdventureCut | undefined => adventureCuts[index - NO_PANTS - 1]?.[0];

export type Look = { skin: number; hair: number; shirt: number; pants: number; style: number; face: number; hat: number; outfit: number; nose: number; cut: number; glasses: number };

const LIMITS: Record<keyof Look, number> = {
  skin: SKIN.length, hair: HAIR.length, shirt: SHIRT.length, pants: PANTS.length, style: HAIR_STYLES.length,
  face: FACES.length, hat: HATS.length, outfit: OUTFITS.length, nose: NOSES.length, cut: CUTS.length, glasses: GLASSES.length,
};
const KEYS = Object.keys(LIMITS) as (keyof Look)[];
/** Keys added after the first release: a saved look or an older client may leave them out. */
const OPTIONAL: readonly (keyof Look)[] = ["face", "hat", "outfit", "nose", "cut", "glasses"];

export const defaultLook = (seat = 0): Look => ({ skin: SKIN.length - 1, hair: 1, shirt: seat % SHIRT.length, pants: 1, style: 0, face: 0, hat: 0, outfit: 0, nose: 0, cut: 0, glasses: 0 });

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
