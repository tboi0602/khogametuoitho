/** One animal per first letter of a player's name. Names are the Vietnamese animal names. */
export type Ears = "round" | "point" | "tall" | "floppy" | "side" | "leaf" | "none";
export type Feature = "muzzle" | "snout" | "beak" | "frog" | "trunk" | "tusks";
export type Mark =
  | "patch" | "eyePatches" | "faceMask" | "stripes" | "spots" | "whiskers" | "beard" | "tuft"
  | "horns" | "antlers" | "antennae" | "crest" | "unicorn" | "mane" | "spikes";

export type Animal = {
  label: string;
  fur: string;
  /** Inner ears, face mask and pig nose. */
  inner: string;
  muzzle: string;
  /** Stripes, patches, mane, horns and other decorations. */
  accent: string;
  ears: Ears;
  feature: Feature;
  marks: readonly Mark[];
};

function animal(label: string, fur: string, inner: string, muzzle: string, accent: string,
  ears: Ears, feature: Feature, ...marks: Mark[]): Animal {
  return { label, fur, inner, muzzle, accent, ears, feature, marks };
}

export const ANIMALS: Readonly<Record<string, Animal>> = {
  A: animal("Alpaca", "#f3e3c3", "#eab8a8", "#fff6e6", "#fff6e6", "tall", "muzzle", "tuft"),
  B: animal("Bò", "#f7f4ee", "#f2b3ad", "#f6b9b4", "#4a3b35", "leaf", "muzzle", "horns", "patch"),
  C: animal("Cáo", "#ff9c57", "#ffd3b8", "#fff6ea", "#fff6ea", "point", "muzzle", "faceMask"),
  D: animal("Dê", "#d9d3c8", "#e9b3a6", "#f3efe8", "#8a7a68", "floppy", "muzzle", "horns", "beard"),
  "Đ": animal("Đười ươi", "#c4581f", "#f0c9a0", "#f0c9a0", "#8f3a10", "round", "muzzle", "faceMask", "tuft"),
  E: animal("Ếch", "#8fdb86", "#c9f2b4", "#d9f7c6", "#4ea64a", "none", "frog"),
  F: animal("Cáo fennec", "#f0cf94", "#f4ada0", "#fff6e6", "#fff6e6", "point", "muzzle", "faceMask"),
  G: animal("Gấu", "#d69a6c", "#f3c6a2", "#fbe3c8", "#8d5a38", "round", "muzzle"),
  H: animal("Hổ", "#f59b2c", "#fbd7a8", "#fff4e4", "#3a2618", "round", "muzzle", "stripes", "whiskers"),
  I: animal("Iguana", "#8fbf45", "#cfe58f", "#d8ec9c", "#4f7d22", "none", "frog", "spikes"),
  J: animal("Báo đốm", "#f2c14b", "#f7dfa0", "#fff4dc", "#6a4318", "round", "muzzle", "spots", "whiskers"),
  K: animal("Khỉ", "#8b5a3c", "#f2cfa8", "#f2cfa8", "#5f3a24", "side", "muzzle", "faceMask"),
  L: animal("Lợn", "#ffb6c6", "#ff9db2", "#ff9db2", "#c95c72", "point", "snout"),
  M: animal("Mèo", "#ffc27a", "#ff9fb6", "#fff3e2", "#e8934a", "point", "muzzle", "stripes", "whiskers"),
  N: animal("Nai", "#e7b27a", "#ffd9be", "#ffebd6", "#9a6a45", "leaf", "muzzle", "antlers", "spots"),
  O: animal("Ong", "#ffcf33", "#fff0a8", "#fff0a8", "#33261a", "none", "muzzle", "antennae", "stripes"),
  P: animal("Gấu trúc", "#fbfaf6", "#3b3b42", "#fbfaf6", "#2d2d33", "round", "muzzle", "eyePatches"),
  Q: animal("Quạ", "#3f4a66", "#6b7796", "#f5a623", "#232b40", "none", "beak", "tuft"),
  R: animal("Rồng", "#35b59a", "#a8e8d4", "#a8e8d4", "#f2b33d", "leaf", "muzzle", "horns", "crest"),
  S: animal("Sư tử", "#f4bb50", "#f8d9a0", "#fff2d6", "#b8641f", "round", "muzzle", "mane", "whiskers"),
  T: animal("Thỏ", "#fff6fa", "#ffb0c8", "#ffffff", "#ff7ba9", "tall", "muzzle", "whiskers"),
  U: animal("Kỳ lân", "#fdfbff", "#f7b6d9", "#fbeaf5", "#a879e0", "point", "muzzle", "unicorn", "tuft"),
  V: animal("Voi", "#9db4cc", "#f0bcc4", "#9db4cc", "#6f87a3", "side", "trunk"),
  W: animal("Hải mã", "#a8745a", "#c99a80", "#d8b49c", "#6f4a38", "none", "tusks", "whiskers"),
  X: animal("Nhím xù", "#f2d3ae", "#d99a74", "#fbe8d2", "#7a5138", "round", "muzzle", "spikes"),
  Y: animal("Chim yến", "#3a6ea8", "#eef6ff", "#f5a623", "#24466e", "none", "beak", "faceMask", "crest"),
  Z: animal("Ngựa vằn", "#f7f7f5", "#d9d9de", "#55525c", "#2b2a30", "leaf", "muzzle", "stripes", "tuft"),
};

/** For names without a Latin letter: digits, emoji, other scripts. */
export const FALLBACK_ANIMAL = animal("Gà con", "#ffe066", "#fff3b0", "#f59b2c", "#e0a800", "none", "beak", "tuft");

/** The first letter of a name, with Vietnamese tone and vowel marks removed; Đ stays its own letter. */
export function initialOf(name: string): string {
  const first = (name.normalize("NFC").match(/\p{L}/u)?.[0] ?? "").toUpperCase();
  return first === "Đ" ? first : first.normalize("NFD").replace(/\p{M}/gu, "");
}

export function animalFor(name: string): Animal {
  return ANIMALS[initialOf(name)] ?? FALLBACK_ANIMAL;
}
