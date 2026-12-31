import {
  adventureCut, adventureTop, CUTS, defaultLook, FACES, HAIR_STYLES, HATS, MINIMAL_NOSE, OUTFITS,
  type AdventureCut, type AdventureTop, type Look,
} from "../../logic/look";

type Styling = Pick<Look, "hair" | "shirt" | "pants"> &
  Partial<Pick<Look, "skin" | "glasses" | "nose" | "body">> & { hat?: (typeof HATS)[number]; face?: (typeof FACES)[number] };

function set(
  name: string,
  background: string,
  style: (typeof HAIR_STYLES)[number],
  top: AdventureTop,
  cut: AdventureCut,
  { hat = "Không", face = "Vui", ...colors }: Styling,
) {
  return {
    name, background,
    look: {
      ...defaultLook(), skin: 0, ...colors,
      style: HAIR_STYLES.indexOf(style), hat: HATS.indexOf(hat), face: FACES.indexOf(face),
      outfit: OUTFITS.findIndex((_, i) => adventureTop(i) === top),
      cut: CUTS.findIndex((_, i) => adventureCut(i) === cut),
    },
  };
}

// All presets use the same editable look sent to the room, with no character-specific gameplay state.
export const adventurePresets = [
  set("Mikasa", "#ffd7ce", "Bob cụp", "scarf", "harness",
    { body: 1, nose: MINIMAL_NOSE, hair: 11, shirt: 17, pants: 13, face: "Mắt to" }),
  set("Hange", "#dce6ba", "Đuôi ngựa", "cape", "harness",
    { body: 1, nose: MINIMAL_NOSE, hair: 0, shirt: 17, pants: 13, face: "Cười tươi", glasses: 2 }),
  set("Nami", "#ffedb7", "Bob tỉa đuôi", "sailor", "chart",
    { body: 1, nose: MINIMAL_NOSE, hair: 9, shirt: 5, pants: 15, face: "Mắt to" }),
  set("Nico Robin", "#ebdcff", "Tóc dài mượt", "winter", "fringe",
    { body: 1, nose: MINIMAL_NOSE, hair: 11, shirt: 21, pants: 16, face: "Mắt biển", hat: "Mũ cao bồi trắng" }),
  set("Levi", "#bde2d0", "Undercut rẽ ngôi 6/4", "cape", "harness",
    { body: 0, hair: 11, shirt: 17, pants: 13, face: "Lạnh lùng" }),
  set("Eren", "#e2ddc2", "Mái bay", "scout", "harness",
    { body: 0, hair: 0, shirt: 17, pants: 13, face: "Lạnh lùng" }),
  set("Armin", "#c9e7fb", "Bob mái bằng", "scout", "harness",
    { body: 0, hair: 3, shirt: 17, pants: 13, face: "Mắt biển" }),
  set("Jean", "#f0d7c4", "French crop", "scout", "harness",
    { body: 0, skin: 1, hair: 2, shirt: 17, pants: 13, nose: 1 }),
  set("Minato", "#d1ebff", "Layer mai dài", "flame", "straps",
    { body: 0, hair: 13, shirt: 18, pants: 14, face: "Mắt biển", hat: "Băng Làng Lá" }),
  set("Hashirama", "#e2e8c8", "Tóc dài mượt", "senju", "straps",
    { body: 0, skin: 1, hair: 0, shirt: 19, pants: 18, hat: "Băng Làng Lá" }),
  set("Tobirama", "#d2e7f1", "Tóc bồng ngắn", "frost", "straps",
    { body: 0, hair: 4, shirt: 20, pants: 18, face: "Vệt đỏ", hat: "Băng Làng Lá" }),
  set("Madara", "#ffd4bc", "Mái xéo dài", "war", "straps",
    { body: 0, hair: 11, shirt: 19, pants: 3, face: "Lạnh lùng" }),
  set("Usopp", "#fae6ba", "Tóc xù tròn", "sling", "sash",
    { body: 0, skin: 2, hair: 0, shirt: 22, pants: 17, face: "Cười xạ thủ", hat: "Khăn kính xạ thủ", nose: 3 }),
];
