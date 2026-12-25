// Client-side prediction with server reconciliation for every action game.
// It only changes what this screen draws for its own character: the host still
// simulates the match, and its result always wins.

export type PredictorOptions<Body> = {
  /** Positions that are predicted and pulled back toward the host. */
  axes: readonly (keyof Body)[];
  /** Radian headings, compared along the shorter way round. */
  angles?: readonly (keyof Body)[];
  /** Further off than this on any axis (a teleport, a respawn), the host position is taken at once. */
  snap: number;
  /** How fast a remaining error fades, per second. Higher corrects harder. */
  ease?: number;
};

const HISTORY_SECONDS = 2;
// With no word from the host for this long, stop walking ahead of it.
const SILENCE_SECONDS = 0.5;
const shortest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createPredictor<Body extends object>({ axes, angles = [], snap, ease = 8 }: PredictorOptions<Body>) {
  const keys = [...axes, ...angles];
  let body: Body | undefined;
  let before: number[] = [];
  let clock = 0;
  let heard = 0;
  let history: Array<{ time: number; at: number[] }> = [];
  // What is still to be corrected. It is spread over frames so nothing jumps.
  let pending = keys.map(() => 0);

  const read = (from: Body) => keys.map((key) => from[key] as number);
  const write = (to: Body, key: keyof Body, value: number) => { (to[key] as number) = value; };

  function reset() {
    body = undefined;
    history = [];
    pending = keys.map(() => 0);
  }

  /** Moves our character one frame. `advance` must use the same movement code as the host. */
  function step(authority: Body, dt: number, advance: (body: Body, dt: number) => void) {
    if (!body) { body = { ...authority }; heard = clock; }
    before = read(body);
    if (clock - heard < SILENCE_SECONDS) advance(body, dt);
    const share = 1 - Math.exp(-ease * dt);
    keys.forEach((key, i) => {
      const shift = pending[i] * share;
      pending[i] -= shift;
      write(body!, key, (body![key] as number) + shift);
      before[i] += shift;
      for (const entry of history) entry.at[i] += shift;
    });
    clock += dt;
    history.push({ time: clock, at: read(body) });
    while (history.length && history[0].time < clock - HISTORY_SECONDS) history.shift();
  }

  /**
   * Compares a host state with where we were when the host saw our keys.
   * `lag` is how long ago that was, in seconds.
   */
  function correct(authority: Body, lag: number) {
    if (!body) return;
    heard = clock;
    const then = history.findLast((entry) => entry.time <= clock - lag) ?? history[0];
    if (!then) return;
    const error = keys.map((key, i) => {
      const off = (authority[key] as number) - then.at[i];
      return i < axes.length ? off : shortest(off);
    });
    if (axes.some((_, i) => Math.abs(error[i]) > snap)) return reset();
    pending = error;
  }

  /** `authority` with our predicted position, `alpha` of the way through the current frame. */
  function view<View extends Partial<Body>>(authority: View, alpha = 1): View {
    if (!body) return authority;
    const t = Math.max(0, Math.min(1, alpha));
    const mine = { ...authority } as Record<keyof Body, unknown>;
    keys.forEach((key, i) => {
      const off = (body![key] as number) - before[i];
      mine[key] = before[i] + (i < axes.length ? off : shortest(off)) * t;
    });
    return mine as View;
  }

  return { step, correct, view, reset, body: () => body };
}
