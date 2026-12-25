/** Frames per second, and how a round trip in ms should be rated. */

/** Returns a tick to call on every frame; it gives a new figure about once a second. */
export function frameCounter() {
  let frames = 0;
  let since: number | null = null;
  let last = 0;
  return (now: number): number | null => {
    // A hidden tab stops drawing; the pause is not a slow second.
    if (since === null || now - last > 1000) {
      since = last = now;
      frames = 0;
      return null;
    }
    last = now;
    frames++;
    if (now - since < 1000) return null;
    const fps = Math.round((frames * 1000) / (now - since));
    frames = 0;
    since = now;
    return fps;
  };
}

/** Low is good (green), middling is slow (yellow), high is bad (red). */
export function pingQuality(ms: number): "good" | "fair" | "poor" {
  return ms < 100 ? "good" : ms < 200 ? "fair" : "poor";
}
