// Character customisation, shared by the lobby picker, the host (validation) and the renderer.
// The last skin, a plain cream, is the default "blank doll" look; it is appended so saved choices keep their meaning.
export const SKIN = ["#f6d7c3", "#eab48f", "#c98d63", "#8d5a3b", "#fbe7dc", "#ffd6e0", "#f1e9de"] as const;
export const HAIR = ["#2b2118", "#6b4226", "#c58c4b", "#f1d27a", "#e8e3da", "#ff8fab", "#7cc6fe", "#9b7ede"] as const;
export const SHIRT = ["#ff8fab", "#7cc6fe", "#a8e5af", "#ffd166", "#c3a6ff", "#fdfdfd", "#ff9f68", "#4d5b7c"] as const;
export const PANTS = ["#4d5b7c", "#8fb8de", "#6b4f3f", "#2d3142", "#b8e0d2", "#f4a261", "#e9edc9"] as const;
export const HAIR_STYLES = ["Trọc", "Tóc ngắn", "Búi tó", "Tóc xù"] as const;
export const FACES = ["Vui", "Tròn mắt", "Tinh nghịch", "Ngái ngủ", "Mắt to", "Cười tươi"] as const;
export const NOSES = ["Mũi nút", "Mũi cao", "Mũi bè"] as const;
export const HATS = ["Không", "Mũ len", "Nón lá", "Vương miện", "Mũ tai bèo", "Tai gấu", "Tai mèo", "Mầm cây"] as const;
export const OUTFITS = ["Áo thun", "Quần yếm", "Khăn quàng", "Áo khoác", "Áo sọc", "Áo bóng chày"] as const;

export type Look = { skin: number; hair: number; shirt: number; pants: number; style: number; face: number; hat: number; outfit: number; nose: number };

const LIMITS: Record<keyof Look, number> = {
  skin: SKIN.length, hair: HAIR.length, shirt: SHIRT.length, pants: PANTS.length, style: HAIR_STYLES.length,
  face: FACES.length, hat: HATS.length, outfit: OUTFITS.length, nose: NOSES.length,
};
const KEYS = Object.keys(LIMITS) as (keyof Look)[];
/** Keys added after the first release: a saved look or an older client may leave them out. */
const OPTIONAL: readonly (keyof Look)[] = ["face", "hat", "outfit", "nose"];

export const defaultLook = (seat = 0): Look => ({ skin: SKIN.length - 1, hair: 1, shirt: seat % SHIRT.length, pants: 1, style: 0, face: 0, hat: 0, outfit: 0, nose: 0 });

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
