export const loungeRadius = 23;
export const consolePosition = { x: 0, z: -8 };
export const campObstacles = [
  { x: -11, z: -13, radius: 5.3 },
  { x: 0, z: -8, radius: 1.1 },
  { x: -7, z: 4, radius: 1.5 },
  { x: 11, z: -8, radius: 0.7 },
  { x: 15, z: -7, radius: 0.7 },
  { x: 18, z: -4, radius: 0.7 },
];
export function loungeFree(x: number, z: number) {
  return (
    Math.hypot(x, z) < loungeRadius &&
    campObstacles.every((o) => Math.hypot(x - o.x, z - o.z) > o.radius + 0.35)
  );
}
