// Snapshot interpolation for every guest screen: draw the others slightly in the
// past, so there are two host states to blend between even when packets arrive
// unevenly or one is lost. The delay follows the connection instead of being fixed.

export type SnapshotBufferOptions<View> = {
  blend(from: View, to: View, t: number): View;
  /** False between two states that must not be blended, such as two rounds. */
  continuous?(from: View, to: View): boolean;
  /** Extra milliseconds kept on top of the measured gap. */
  margin?: number;
  minDelay?: number;
  maxDelay?: number;
};

// Packets kept to judge the host clock: about two seconds at the usual rate.
const CLOCK_SAMPLES = 40;
// Later than this against the recent best means the host clock stopped, not the network.
const CLOCK_STOPPED_MS = 500;

export function createSnapshotBuffer<View>({ blend, continuous, margin = 8, minDelay = 0, maxDelay = 150 }: SnapshotBufferOptions<View>) {
  let frames: Array<{ view: View; at: number }> = [];
  let lateness: number[] = [];
  let arrived: number | undefined;
  let delay = 0;
  let shown = -Infinity;

  function reset() {
    frames = [];
    lateness = [];
    arrived = undefined;
    delay = 0;
    shown = -Infinity;
  }

  /** `sent` is the host's own clock in milliseconds, when the state carries one. */
  function push(view: View, now: number, sent = now) {
    const last = frames.at(-1);
    if (last && continuous && !continuous(last.view, view)) reset();
    // The quickest recent packet tells where the host clock sits against ours. Only
    // recent ones count: a host in a background tab stops its clock and falls behind.
    const late = now - sent;
    if (lateness.length && late - Math.min(...lateness) > CLOCK_STOPPED_MS) lateness = [];
    lateness.push(late);
    if (lateness.length > CLOCK_SAMPLES) lateness.shift();
    const at = sent + Math.min(...lateness);
    if (arrived !== undefined) {
      const needed = Math.min(maxDelay, Math.max(minDelay, now - arrived + (now - at) + margin));
      // Grow at once when packets stall, shrink slowly once they are steady.
      delay = Math.max(needed, delay - 1);
    }
    arrived = now;
    // The clock estimate moved back a long way: what was queued after `at` is misplaced.
    while (frames.length && frames.at(-1)!.at > at + 50) frames.pop();
    const newest = frames.at(-1);
    if (newest && at <= newest.at) newest.view = view;
    else frames.push({ view, at });
    if (frames.length > 16) frames.shift();
  }

  function sample(now: number): View | null {
    if (!frames.length) return null;
    // A longer delay holds the picture for a moment; it never plays backwards.
    const time = (shown = Math.max(shown, now - delay));
    let i = frames.length - 1;
    while (i > 0 && frames[i - 1].at > time) i--;
    const to = frames[i];
    if (i === 0 || to.at <= time) return to.view;
    const from = frames[i - 1];
    return blend(from.view, to.view, Math.max(0, Math.min(1, (time - from.at) / (to.at - from.at))));
  }

  return { push, sample, reset, latest: () => frames.at(-1)?.view ?? null, delay: () => delay };
}
