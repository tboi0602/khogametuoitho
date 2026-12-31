import {
  animeGear,
  animeParts,
  costumes,
  cuteCut,
  cuteTop,
  CUTS,
  defaultLook,
  FACES,
  HAIR_STYLES,
  HATS,
  MINIMAL_NOSE,
  OUTFITS,
  type AnimeGear,
  type AnimeStyle,
  type Costume,
  type CuteCut,
  type CuteTop,
  type Look,
} from "../../logic/look";
import { festivalGroups } from "./festival-presets";
import { adventurePresets } from "./adventure-presets";

function preset(name: string, background: string, look: Partial<Look>) {
  return { name, background, look: { ...defaultLook(), ...look } };
}

function cutePreset(
  name: string,
  background: string,
  body: 0 | 1,
  hairStyle: (typeof HAIR_STYLES)[number],
  top: CuteTop,
  cut: CuteCut,
  face: (typeof FACES)[number],
  extra: Partial<Look>,
) {
  return preset(name, background, {
    body,
    nose: body === 1 ? MINIMAL_NOSE : 0,
    style: HAIR_STYLES.indexOf(hairStyle),
    outfit: OUTFITS.findIndex((_, i) => cuteTop(i) === top),
    cut: CUTS.findIndex((_, i) => cuteCut(i) === cut),
    face: FACES.indexOf(face),
    ...extra,
  });
}

function costume(id: Costume, name: string, background: string, look: Partial<Look>) {
  const theme = costumes.find(item => item.id === id)!;
  return preset(name, background, { ...look, hat: HATS.indexOf(theme.hat), outfit: OUTFITS.indexOf(theme.top) });
}

// Brand-new signature Cute Nam & Nữ collection (color indices account for main's festival palette slots!).
export const cuteCollection = [
  cutePreset("Nữ Sinh", "#ffe6ef", 1, "Hai chùm nơ", "sailorBow", "pleated", "Dịu dàng", {
    skin: 4, hair: 15, shirt: 32, pants: 25,
  }),
  cutePreset("Mochi", "#ffdce8", 1, "Bob mái bằng", "bunnyHoodie", "pleated", "Mắt to", {
    skin: 4, hair: 16, shirt: 30, pants: 26,
  }),
  cutePreset("Bánh Dâu", "#ffe9f4", 1, "Búi Na Tra", "princess", "ruffleSkirt", "Long lánh", {
    skin: 5, hair: 17, shirt: 0, pants: 27,
  }),
  cutePreset("Trà Sữa", "#f5e7ff", 1, "Mái thưa công chúa", "cardigan", "pleated", "Mèo con", {
    skin: 4, hair: 16, shirt: 34, pants: 28,
  }),
  cutePreset("Bảnh Trai", "#d7ecff", 0, "Two-block Hàn", "varsity", "jogger", "Vui", {
    skin: 0, hair: 19, shirt: 31, pants: 26,
  }),
  cutePreset("Nam Sinh", "#dff5e8", 0, "Tóc xù cute", "vestShirt", "sportShorts", "Cười tươi", {
    skin: 0, hair: 15, shirt: 31, pants: 25,
  }),
  cutePreset("Phố Đêm", "#dde6fb", 0, "Vuốt năng động", "streetHoodie", "jogger", "Ngầu lòi", {
    skin: 1, hair: 11, shirt: 7, pants: 11,
  }),
  cutePreset("Mèo Kem", "#daf4ff", 0, "Layer Hàn", "bunnyHoodie", "sportShorts", "Mèo con", {
    skin: 4, hair: 17, shirt: 33, pants: 1, nose: MINIMAL_NOSE,
  }),
];

export const cartoons = [
  costume("captain", "Sao Biển", "#c8edff", { body: 0, skin: 1, style: 4, hair: 3, shirt: 8, pants: 3, cut: 1, face: 2 }),
  costume("diver", "Bọt Sóng", "#ffdfba", { body: 0, skin: 2, style: 8, hair: 0, shirt: 6, pants: 8, cut: 4, face: 5 }),
  costume("chef", "Bếp Tôm", "#ffdbd9", { body: 0, skin: 4, style: 5, hair: 9, shirt: 5, pants: 9, cut: 2, face: 4 }),
  costume("moon", "Ninja Trăng", "#e8dfff", { body: 0, skin: 3, style: 6, hair: 4, shirt: 10, pants: 3, cut: 3, face: 2 }),
  costume("fox", "Cáo Lửa", "#ffedb9", { body: 0, skin: 0, style: 4, hair: 1, shirt: 9, pants: 7, cut: 3, face: 5 }),
  costume("lotus", "Sen Gió", "#d3f5e8", { body: 1, nose: MINIMAL_NOSE, skin: 1, style: 7, hair: 10, shirt: 0, pants: 8, cut: 3, face: 0 }),
  costume("bunny", "Thỏ Máy", "#d6e6ff", { body: 0, skin: 5, style: 6, hair: 7, shirt: 11, pants: 3, cut: 4, face: 1 }),
  costume("school", "Sao Nhí", "#ffe1ed", { body: 1, nose: MINIMAL_NOSE, skin: 2, style: 5, hair: 0, shirt: 3, pants: 0, cut: 2, face: 0 }),
];

const classics = [
  preset("Mầm non", "#d7f4cf", { body: 0, hat: 7, style: 1, shirt: 2, outfit: 1, face: 5 }),
  preset("Gấu mật", "#ffe6bc", { body: 0, hat: 5, skin: 1, shirt: 3, pants: 2, face: 4, nose: 2, outfit: 2 }),
  preset("Mèo mơ", "#eee3ff", { body: 1, nose: MINIMAL_NOSE, hat: 6, shirt: 4, hair: 7, style: 1, face: 3, outfit: 4 }),
  preset("Bé Bông", "#ffdfeb", { body: 1, nose: MINIMAL_NOSE, hat: 1, skin: 0, face: 1, pants: 0, outfit: 1 }),
  preset("Tí Hon", "#ffe8cf", { body: 0, hat: 2, shirt: 6, pants: 2, skin: 2, face: 0, style: 1 }),
  preset("Hoàng tử", "#dbe8ff", { body: 0, hat: 3, shirt: 7, pants: 3, style: 1, hair: 3, outfit: 3, face: 2 }),
  preset("Sóng xanh", "#cff4f6", { body: 0, hat: 4, shirt: 1, pants: 0, skin: 3, face: 5, outfit: 4 }),
  preset("Kẹo bông", "#ffe2df", { body: 1, nose: MINIMAL_NOSE, hair: 5, style: 3, shirt: 0, pants: 4, skin: 4, outfit: 5, face: 4 }),
];

function hero(
  name: string,
  id: AnimeStyle,
  background: string,
  gear: AnimeGear | null,
  colors: Pick<Look, "hair" | "skin" | "shirt" | "pants" | "cut"> & Partial<Pick<Look, "body" | "nose">>,
) {
  const part = animeParts.find(entry => entry.id === id)!;
  return preset(name, background, {
    ...colors,
    style: HAIR_STYLES.indexOf(part.hair),
    face: FACES.indexOf(part.face),
    hat: gear ? HATS.findIndex((_, index) => animeGear(index) === gear) : 0,
    outfit: OUTFITS.indexOf(part.top),
  });
}

export const anime = [
  hero("Luffy", "luffy", "#ffe1b3", "straw", { body: 0, skin: 1, hair: 11, shirt: 12, pants: 10, cut: 5 }),
  hero("Zoro", "zoro", "#cfefce", "gold", { body: 0, skin: 1, hair: 12, shirt: 5, pants: 11, cut: 6 }),
  hero("Sanji", "sanji", "#fff0b8", null, { body: 0, skin: 0, hair: 13, shirt: 13, pants: 11, cut: 6 }),
  hero("Naruto", "naruto", "#ffdfca", "leaf", { body: 0, skin: 0, hair: 13, shirt: 14, pants: 12, cut: 7 }),
  hero("Sasuke", "sasuke", "#cfdeff", "leaf", { body: 0, skin: 4, hair: 11, shirt: 15, pants: 13, cut: 8 }),
  hero("Sakura", "sakura", "#ffdaea", "ribbon", { body: 1, nose: MINIMAL_NOSE, skin: 4, hair: 14, shirt: 16, pants: 14, cut: 9 }),
];

const ANIME_SERIES = [
  { title: "One Piece", names: ["Luffy", "Zoro", "Nami", "Usopp", "Sanji", "Nico Robin"] },
  { title: "Naruto", names: ["Naruto", "Sasuke", "Sakura", "Minato", "Hashirama", "Tobirama", "Madara"] },
  { title: "Attack on Titan", names: ["Eren", "Mikasa", "Armin", "Levi", "Hange", "Jean"] },
] as const;

const animePool = [...anime, ...adventurePresets];
const byName = new Map(animePool.map((entry) => [entry.name, entry]));
const placed = new Set<string>();
const animeGroups = ANIME_SERIES.map(({ title, names }) => ({
  title,
  items: names.flatMap((name) => {
    const entry = byName.get(name);
    if (!entry) return [];
    placed.add(name);
    return [entry];
  }),
}));
const extraAnime = animePool.filter((entry) => !placed.has(entry.name));

export const presetGroups = [
  { title: "Dễ thương (Nam & Nữ)", items: cuteCollection },
  ...festivalGroups,
  ...animeGroups,
  ...(extraAnime.length ? [{ title: "Anime khác", items: extraAnime }] : []),
  { title: "Hoạt hình", items: cartoons },
  { title: "Phối sẵn", items: classics },
];

export const collections = presetGroups.map((group) => group.items);
export const outfits = collections.flat();
