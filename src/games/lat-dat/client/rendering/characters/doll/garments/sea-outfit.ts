import * as T from "three";
import { slingBag } from "./sling-bag";
import { cream, spine, tint, torso, type Fabric } from "./fabric";

const navy = new T.Color("#223b72");
const gold = new T.Color("#f8c75a");

export function seaOutfit(f: Fabric, style: "sling" | "winter" | "sailor", paint: T.Color) {
  const { loft, wrap } = f;
  if (style === "sailor") {
    for (const y of [1.009, 1.076, 1.35]) {
      const chest = y > 1.3;
      loft(torso, [
        [y, chest ? 0.292 : 0.302, chest ? 0.32 : 0.37, chest ? 0.032 : 0.059],
        [y+(chest ? 0.102 : 0.033),0.301,chest ? 0.289 : 0.369,chest ? 0.009 : 0.062],
      ], navy, 32);
    }
    for (const sign of [-1,1]) {
      loft(torso, [
        [1.317,0.027,0.016,0.39,0],[1.437,0.045,0.019,0.298,sign*0.117],
        [1.554,0.044,0.019,0.202,sign*0.19],[1.62,0.038,0.015,0.16,sign*0.17],
      ], navy, 10);
    }
    return;
  }
  if (style === "winter") {
    wrap([
      [0.548,0.478,0.38,-0.081,1.242],[0.655,0.45,0.337,-0.04,1.172],
      [0.84,0.391,0.305,-0.015,0.994],[1.052,0.343,0.402,0.063,0.824],
      [1.255,0.321,0.379,0.055,0.725],[1.468,0.365,0.322,0.015,0.62],
      [1.576,0.384,0.268,0,0.621],[1.662,0.24,0.184,0,0.73],
    ], cream, 0.022, tint(paint,-0.18));
    for (const s of [-1,1]) {
      for (let i=0; i<5; i++) {
        const x = s*(0.16+0.022*i), z = 0.295-i*0.036, y = 1.374+0.056*i;
        loft(torso, [[y-0.066,0.021,0.022,z,x],[y,0.066,0.07,z,x],[y+0.065,0.024,0.026,z,x]], cream, 9);
      }
      for (let i=0; i<4; i++) {
        const y = 1.132+i*0.073, z = 0.445-i*0.03;
        loft(torso, [[y,0.014,0.018,z,0.065*s],[y+0.021,0.015,0.016,z-0.004,0.065*s]], gold, 8);
      }
    }
    return;
  }
  // A sleeveless bib with a canvas strap, two brass fasteners and a side bag.
  // Pin the bib to the same pelvis/chest blend as the bare surface.
  // Intermediate rings keep the side of the waist covered on deep bends.
  loft(spine, [
    [0.956,0.27,0.294,0.043], [0.994,0.27,0.329,0.048],
    [1.018,0.267,0.34,0.053], [1.051,0.26,0.347,0.057],
    [1.11,0.26,0.347,0.065], [1.18,0.259,0.344,0.062],
    [1.25,0.256,0.33,0.055], [1.32,0.255,0.312,0.038],
    [1.38,0.253,0.291,0.021], [1.408,0.246,0.276,0.016],
    [1.414,0.218,0.242,0.015],
  ], paint, 32);
  for (const s of [-1,1]) {
    const x = 0.122*s;
    loft(torso, [
      [1.342,0.035,0.023,0.305,x],[1.407,0.034,0.022,0.249,x],
      [1.513,0.036,0.027,0.197,x],[1.606,0.034,0.035,0.142,x],
      [1.641,0.034,0.149,0,x],[1.657,0.028,0.114,0,x],
    ], paint, 12);
    loft(torso, [[1.358,0.031,0.018,0.317,x],[1.398,0.033,0.02,0.296,x]],gold,10);
    loft(torso, [[1.371,0.037,0.019,-0.238,x],[1.51,0.035,0.024,-0.192,x],[1.641,0.035,0.036,-0.124,x]],paint,10);
  }
  slingBag(f);
}
