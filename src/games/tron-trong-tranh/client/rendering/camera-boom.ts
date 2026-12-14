// Retract immediately to avoid clipping. Ease back out after passing a corner.
export function cameraBoom() {
  let length = 0,
    last = -Infinity,
    subject = "";
  return (key: string, target: number, now: number) => {
    if (subject !== key || now - last > 200 || target <= length)
      length = target;
    else length += (target - length) * (1 - Math.exp(-(now - last) / 95));
    subject = key;
    last = now;
    return length;
  };
}
