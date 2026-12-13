export const pathDistance = (x: number, z: number) =>
  Math.abs(x - 2 * Math.sin(z * 0.33)) -
  (1.09 + 0.12 * Math.sin(z * 2.9) + 0.08 * Math.cos(z * 5.73));
