// One increment is one footfall. Count displacement after collision resolution.
export function stepProgress(
  dx: number,
  dz: number,
  sprint: boolean,
  crouch = false,
) {
  return Math.hypot(dx, dz) / (crouch ? 0.52 : sprint ? 0.88 : 0.72);
}
