import * as T from "three";
import { HIP_X, SIDE } from "../../../../../logic/ragdoll/anatomy";
import { cream, tint, torso, type Fabric } from "./fabric";

export function battleArmor(f: Fabric, style: "senju" | "war" | "frost", paint: T.Color) {
  const { loft } = f;
  const fur = style === "frost", war = style === "war";
  const seam = tint(paint, -0.55);
  const steel = new T.Color("#d3bc8c");
  loft(torso, [
    [1,0.305,0.38,0.057], [1.115,0.319,0.397,0.065],
    [1.187,0.309,0.385,0.059], [1.28,0.314,0.373,0.045],
    [1.366,0.305,0.335,0.036], [1.479,0.341,0.298,0.013],
    [1.536,0.315,0.262], [1.579,0.212,0.246], [1.603,0.178,0.164],
  ], paint, 24);
  // Plated shoulders follow the upper arm and side guards travel with each thigh.
  for (const side of ["L","R"] as const) {
    const s = SIDE[side];
    for (let i=0; i<3; i++) {
      const x = s*(0.388-i*0.021), y = 1.341+i*0.083;
      const arm = `upperArm${side}` as const;
      const w = 0.151+i*0.005;
      loft(arm, [
        [y,w-0.02,0.157,0,x],[y+0.008,w,0.182,0,x],
        [y+0.096,w-0.004,0.174,0,x-0.013*s],
        [y+0.117,w-0.035,0.134,0,x-0.041*s],
      ], tint(paint,i*0.057), 16);
      loft(arm, [[y+0.01,w+0.002,0.184,0,x],[y+0.024,w+0.002,0.184,0,x]], seam, 16);
    }
    for (let i=0; i<(war ? 4 : 3); i++) {
      const x = s*(HIP_X + 0.15+0.028*i), y = 0.787-0.114*i;
      loft(`thigh${side}`, [
        [y,0.045,0.199,0,x], [y+0.021,0.062,0.209,0,x],
        [y+0.137,0.064,0.187,0,x-0.029*s],
      ], tint(paint,-0.046*i), 10);
    }
    for (const y of [1.198,1.339,1.438]) {
      const x = s*(war ? 0.077 : 0.175);
      const z = (war ? 0.462 : 0.406) - (y - 1.198)*0.419;
      loft(torso, [[y,0.014,0.01,z,x],[y+0.029,0.014,0.011,z-0.008,x]], steel, 8);
    }
  }
  for (const y of [1.018,1.115]) loft(torso, [
    [y,0.324,0.416,0.058],[y+0.018,0.324,0.416,0.058],
  ], seam, 28);
  if (war) {
    f.wrap([[0.655,0.388,0.292,-0.059,1.39],[0.93,0.354,0.351,0.032,1.267],[1.011,0.277,0.33,0.05,1.261]],
      new T.Color("#363345"), 0.025, new T.Color("#262435"));
    f.panel([[1.128,0.008,0,0.457],[1.291,0.01,0,0.408],[1.484,0.009,0,0.321],[1.562,0.007,0,0.268]],seam);
  }
  if (fur) {
    for (let i=0; i<16; i++) {
      const a = i*Math.PI/8, x = 0.304*Math.sin(a), z = 0.253*Math.cos(a);
      const y = 1.567-0.022*Math.cos(a)+0.01*(i%2);
      loft("chest", [
        [y-0.079,0.018,0.018,z,x], [y-0.053,0.082,0.079,z,x],
        [y+0.021,0.099,0.094,z,x],[y+0.084,0.073,0.078,z,x],
        [y+0.123,0.012,0.011,z,x],
      ], cream, 9);
    }
  }
}

export function flameCoat(f: Fabric) {
  const flame = new T.Color("#e53331");
  f.wrap([
    [0.584,0.437,0.329,-0.073,1.12], [0.698,0.417,0.314,-0.031,1.01],
    [0.93,0.365,0.365,0.029,0.81], [1.19,0.343,0.421,0.055,0.72],
    [1.4,0.331,0.337,0.013,0.66], [1.557,0.38,0.272,0,0.578],
    [1.637,0.279,0.208,0,0.57], [1.705,0.302,0.228,0,0.696],
  ], cream, 0.025, new T.Color("#61233f"));
  f.wrap([[0.564,0.443,0.336,-0.073,1.12],[0.64,0.439,0.335,-0.053,1.05]], flame);
  for (let i=-6; i<=6; i++) {
    const a=i*0.329, x=Math.sin(a), z=-Math.cos(a);
    const y=i%2 ? 0.785 : 0.733;
    f.loft(torso, [
      [0.63,0.064,0.053,0.323*z-0.058,0.427*x],
      [0.675,0.046,0.044,0.326*z-0.038,0.422*x],
      [y,0.003,0.004,0.336*z-0.017,0.417*x+0.039],
    ], flame, 8);
  }
  f.panel([[1.045,0.012,0,0.43],[1.169,0.012,0,0.434],[1.37,0.012,0,0.334],[1.574,0.012,0,0.228]], tint(cream,-0.65));
  f.panel([[1.475,0.17,0.038,0.291],[1.506,0.18,0.038,0.279]], flame);
}
