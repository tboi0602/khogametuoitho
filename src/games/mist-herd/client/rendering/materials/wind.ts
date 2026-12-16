export function breeze() {
  return { value: 0 };
}
export type Wind = ReturnType<typeof breeze>;
export const sway =
  "sin(uWind*1.37-p.x*.59-p.z*.36)+.39*sin(uWind*2.19-p.z*1.13+p.x*.28)";

// Work in world space so randomly rotated instances bend downwind together.
export const breezeOffset = `
  vec3 p=instanceMatrix[3].xyz;
  float gust=(${sway});
  float ripple=sin(uWind*3.1-p.x*1.2-p.z*.53+position.x+position.z*.7);
  vec2 drift=vec2(.34+gust+.19*ripple,.4*gust+.26*ripple);
  float bend=canopyWind ? .026*max(0.,position.y-2.45)
    : sprigWind*max(0.,position.y)*smoothstep(0.,.45,position.y);
  transformed.xz+=vec2(dot(instanceMatrix[0].xz,drift),
                       dot(instanceMatrix[2].xz,drift))*bend;
  transformed.y-=bend*.16*dot(drift,drift);
`;
