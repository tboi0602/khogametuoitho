import * as T from "three";
import type { AdventureTop } from "../../../../../logic/look";
import { BIND_PARTS, PART_INDEX } from "../../../../../logic/ragdoll/anatomy";
import { cream, tint, torso, type Fabric, type Row } from "./fabric";
import { battleArmor, flameCoat } from "./shinobi-armor";
import { scoutCape } from "./scout-cape";
import { seaOutfit } from "./sea-outfit";

const leather = new T.Color("#513735");
const brass = new T.Color("#fbd074");

function scouts(f: Fabric, style: AdventureTop, jacket: T.Color) {
  const { loft, wrap } = f;
  // Cropped jacket, raised harness straps and belt.
  wrap([
    [1.199, 0.303, 0.374, 0.063, 0.52], [1.297, 0.291, 0.34, 0.042, 0.427],
    [1.437, 0.302, 0.299, 0.013, 0.39], [1.556, 0.393, 0.239, 0, 0.425],
    [1.622, 0.305, 0.206, 0, 0.61], [1.666, 0.148, 0.15, 0, 0.72],
  ], jacket);
  loft(torso, [[1.017, 0.302, 0.372, 0.055], [1.074, 0.31, 0.38, 0.059]], leather, 28);
  for (const s of [-1, 1]) {
    loft(torso, [
      [1.042, 0.019, 0.014, 0.413, s*0.11], [1.18, 0.02, 0.013, 0.412, s*0.124],
      [1.32, 0.025, 0.015, 0.348, s*0.129], [1.46, 0.026, 0.016, 0.275, s*0.144],
      [1.596, 0.025, 0.014, 0.202, s*(style === "cape" ? 0.112 : 0.171)], [1.65, 0.027, 0.013, 0.138, s*0.131],
    ], leather, 10);
    loft(torso, [[1.296,0.033,0.021,0.365,s*0.128],[1.34,0.033,0.021,0.345,s*0.131]], brass, 10);
    loft(torso, [[1.385,0.045,0.021,0.225,s*0.194],[1.478,0.053,0.023,0.219,s*0.194]], tint(jacket,0.16), 10);
  }
  if (style === "scarf") {
    const red = new T.Color("#a82032");
    loft("chest", [
      [1.482,0.208,0.242],[1.532,0.339,0.284],[1.592,0.32,0.271],[1.665,0.251,0.234],[1.69,0.132,0.128],
    ], red, 28);
    loft(torso, [
      [1.122,0.055,0.013,0.349,0.212],[1.327,0.076,0.02,0.286,0.194],
      [1.507,0.073,0.023,0.259,0.133],[1.565,0.054,0.021,0.221,0.177],
    ], red, 12);
  } else if (style === "cape") {
    scoutCape(f);
  }
  // Two staggered wings on the shield at the back, visible from the play camera.
  const offset = style === "cape" ? -0.086 : 0;
  loft(torso, [
    [1.219,0.011,0.019,-0.319+offset],[1.285,0.143,0.027,-0.301+offset],
    [1.479,0.155,0.023,-0.267+offset],[1.494,0.113,0.018,-0.257+offset],
  ], leather, 10);
  for (const s of [-1,1]) for (let i=0; i<3; i++) {
    const y = 1.269+i*0.049;
    loft(torso, [[y,0.019,0.011,-0.341+i*0.01+offset,-0.015*s],
      [y+0.083,0.036,0.014,-0.326+i*0.01+offset,0.071*s],
      [y+0.121,0.009,0.01,-0.312+i*0.01+offset,0.108*s]], s===1 ? cream : new T.Color("#7eb9da"), 8);
  }
}

type Sleeve = (f: Fabric, side: "L" | "R", color: T.Color, long: boolean, trim: T.Color, shoulder?: T.Color) => void;

export function adventureShirt(f: Fabric, style: AdventureTop, color: T.Color, shape: Row[], sleeve: Sleeve) {
  const scout = style === "scarf" || style === "cape" || style === "scout";
  const armor = style === "senju" || style === "war" || style === "frost";
  const under = armor ? new T.Color("#292c32") : scout ? cream : color;
  const navy = new T.Color("#1d365a");
  if (style === "sling") return seaOutfit(f,style,color);
  f.loft(torso, shape, under, 32);
  for (const side of ["L","R"] as const) {
    const short = style === "sailor";
    const arm = scout ? color : style === "winter" || short ? cream : style === "flame" ? navy : under;
    sleeve(f, side, arm, !short, short ? navy : tint(arm,-0.18), style === "flame" ? cream : arm);
    if (style === "flame") {
      const bone = `upperArm${side}` as const;
      const x = BIND_PARTS[PART_INDEX[bone]].at[0];
      f.loft(bone, [[1.342,0.14,0.142,0,x],[1.485,0.144,0.165,0,x],[1.569,0.135,0.134,0,x*0.92],
        [1.616,0.046,0.066,0,x*0.8]], cream, 18);
    }
  }
  if (scout) scouts(f,style,color);
  else if (armor) battleArmor(f,style,color);
  else if (style === "flame") flameCoat(f);
  else seaOutfit(f,style,color);
}
