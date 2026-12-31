import type * as T from "three";
import { addCuteHair } from "./cute-hair";
import { addSalonCut } from "./salon-cuts";
import { animeHair, animeGear, cuteHair, hatTheme, salonStyle } from "../../../../logic/look";
import { cuts, type Cut } from "./natural-hair";
import { hairSculpt } from "./hair-sculpt";
import { addAnimeDetails, addModernDetails } from "./hair-locks";

const catalog: Record<number, Cut> = {
  // 1: Layer Hàn — smooth, soft bouncy Korean layered crop
  1: { fringe: 0.34, temple: -0.22, nape: -0.46, part: 0.12, lift: 0.08, sweep: 0.28, ripple: 0.048, fullness: 0.11, bob: true },
  // 2: Búi cao — sleek pulled-back crown + high bun
  2: { fringe: 0.46, temple: -0.06, nape: -0.28, part: 0, lift: 0.06, sweep: 0, ripple: 0.024, fullness: 0.065 },
  // 3: Xoăn bồng — unified pillowy Meta cloud curls with visible fluffy scallops (zero grape balls!)
  3: { fringe: 0.38, temple: -0.34, nape: -0.52, part: 0, lift: 0.06, sweep: 0.1, ripple: 0.065, fullness: 0.145, cloud: 0.24, curls: 0.14 },
  // 4: Mái 7/3 — sleek Korean 7/3 side part with smooth swept wave
  4: { fringe: 0.38, temple: -0.24, nape: -0.44, part: 0.48, lift: 0.24, sweep: -0.78, ripple: 0.036, fullness: 0.105 },
  // 5: Hai chùm — neat parted crown + cute smooth twin pigtails
  5: { fringe: 0.42, temple: -0.22, nape: -0.36, part: 0, lift: 0.12, sweep: 0, ripple: 0.028, fullness: 0.08, curtain: 0.08 },
  // 6: Vuốt pompadour — tight tapered sides + seamless high swept pompadour wave built organically into crown
  6: { fringe: 0.52, temple: 0.14, nape: -0.14, part: -0.32, lift: 0.12, sweep: 0.68, ripple: 0.032, fullness: 0.082, quiff: 0.34 },
  // 7: Búi đôi — sleek crown + symmetrical high space buns
  7: { fringe: 0.44, temple: -0.1, nape: -0.3, part: 0, lift: 0.08, sweep: 0, ripple: 0.024, fullness: 0.068 },
  // 8: Wolf-cut — balanced modern layered shag with symmetrical soft outward-flared hem
  8: { fringe: 0.38, temple: -0.44, nape: -0.84, part: 0, lift: 0.14, sweep: 0.04, ripple: 0.048, fullness: 0.1, flare: 0.22, waves: 0.14, curtain: 0.08 },

  // 15–20: Brand-new iconic Facebook / Meta Avatar hairstyles!
  // 15: Đuôi ngựa — sleek pulled-back crown + S-curved flowing high ponytail
  15: { fringe: 0.48, temple: -0.06, nape: -0.26, part: 0, lift: 0.05, sweep: 0, ripple: 0.022, fullness: 0.065 },
  // 16: Mái bay — Gen-Z 5/5 middle-part curtain bangs framing the temples
  16: { fringe: 0.44, temple: -0.42, nape: -0.62, part: 0, lift: 0.2, sweep: 0, ripple: 0.038, fullness: 0.105, curtain: 0.14 },
  // 17: Tóc dài mượt — classic Meta sleek long straight hair cascading to shoulders
  17: { fringe: 0.44, temple: -0.82, nape: -1.16, part: 0.16, lift: 0.18, sweep: -0.14, ripple: 0.026, fullness: 0.095 },
  // 18: Sóng nước — glamorous Meta long beach waves with soft S-curls
  18: { fringe: 0.42, temple: -0.86, nape: -1.18, part: -0.26, lift: 0.2, sweep: 0.28, ripple: 0.044, fullness: 0.115, waves: 0.45, flare: 0.16 },
  // 19: Vuốt ngược — sharp Meta modern gentleman slick-back fade built seamlessly into crown
  19: { fringe: 0.56, temple: 0.18, nape: -0.12, part: 0, lift: 0.04, sweep: 0, ripple: 0.038, fullness: 0.072, quiff: 0.28 },
  // 20: Bob mái bằng — adorable airy chibi bob with lower soft wispy bangs (matches Mochi concept!)
  20: { fringe: 0.23, temple: -0.78, nape: -0.84, part: 0, lift: 0.04, sweep: 0, ripple: 0.036, fullness: 0.092, bob: true, blunt: false },
};

/** One static hair mesh for the game, portraits and changing room. */
export function buildHair(style: number, material: T.Material, hat = 0) {
  if (style === 0) return null;
  const hero = animeHair(style);
  const gear = animeGear(hat);
  const theme = hatTheme(hat);
  const freeTop = hat === 0 || gear === "gold" || gear === "ribbon" || gear === "leaf" || theme === "moon";
  const builder = hairSculpt(hat);
  const cute = cuteHair(style);
  if (cute) {
    addCuteHair(builder, cute, freeTop);
    return builder.finish(material);
  }
  const salon = salonStyle(style);
  if (salon) {
    addSalonCut(builder, salon, hat === 0 || gear === "gold");
    return builder.finish(material);
  }
  builder.crown(hero ? cuts[hero] : (catalog[style] ?? catalog[1]));
  if (hero) addAnimeDetails(builder, hero, freeTop);
  else addModernDetails(builder, style, freeTop);
  return builder.finish(material);
}
