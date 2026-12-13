// Exact critically damped step, stable even at a low refresh rate.
export function spring(rate: number) {
  let value = 0,
    speed = 0;
  return (goal: number, dt: number) => {
    const gap = value - goal,
      b = speed + rate * gap,
      decay = Math.exp(-rate * dt);
    value = goal + (gap + b * dt) * decay;
    speed = (speed - rate * b * dt) * decay;
    return value;
  };
}
