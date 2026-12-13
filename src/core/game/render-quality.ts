// Lower only raster resolution during sustained pressure. Game time and
// pointer coordinates always use the original logical size.
export function createRenderQuality() {
  let last = 0;
  let elapsed = 0;
  let frames = 0;
  let reduced = false;
  let recovery = 10000;
  return (now: number) => {
    const interval = now - last;
    last = now;
    if (interval <= 0 || interval > 250) {
      elapsed = frames = 0;
    } else {
      elapsed += interval;
      frames++;
    }
    if (elapsed >= (reduced ? recovery : 2000)) {
      const average = elapsed / frames;
      if (!reduced && average > 26) reduced = true;
      else if (reduced && average < 19) {
        reduced = false;
        recovery = Math.min(60000, recovery * 2);
      }
      elapsed = frames = 0;
    }
    return reduced ? 0.75 : 1;
  };
}
