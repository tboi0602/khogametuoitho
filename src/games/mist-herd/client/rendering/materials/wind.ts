export function breeze() {
  return { value: 0 };
}
export type Wind = ReturnType<typeof breeze>;
export const sway =
  "sin(uWind*1.65+p.x*.71+p.z*.93)+.37*sin(uWind*2.4+p.z*1.27)";
