import { blank, hex, encode, type Sample } from "../../logic/paint/skin";
// Brush sizes in the stroke format are thousandths of one model unit.
export const brushRadius = (size: number) => size / 1000;

export function brush() {
  // Ordinary strokes only need the previous end offset. Keep the old
  // document itself only when a fill or clear would discard its prefix.
  const history: (number | string)[] = [];
  let skin = blank,
    seq = 0,
    last: Sample | undefined,
    style = "";
  let beginning = false;
  function remember() {
    last = undefined;
    beginning = true;
  }
  function record(replace = false) {
    beginning = false;
    last = undefined;
    const top = history.at(-1);
    if (top === skin) return;
    if (top === skin.length) {
      if (replace) history[history.length - 1] = skin;
      return;
    }
    history.push(replace ? skin : skin.length);
    if (history.length > 50) history.shift();
  }
  function set(next: string) {
    if (next !== skin) {
      skin = next;
      seq++;
    }
  }
  function dab(p: Sample | undefined, color: number, radius: number, pose = 0) {
    if (!p) {
      last = undefined;
      return;
    }
    if (beginning) record();
    radius = Math.min(80, Math.max(1, Math.round(radius)));
    const header =
      "." +
      pose.toString(36) +
      radius.toString(16).padStart(2, "0") +
      hex(color);
    const gap = last
      ? Math.hypot(last.x - p.x, last.y - p.y, last.z - p.z)
      : Infinity;
    if (gap < Math.max(0.001, radius * 0.00016) && header === style) return;
    const next =
      skin + (gap > 0.085 || header !== style ? header : "") + encode(p);
    set(next);
    style = header;
    last = p;
  }
  return {
    reset() {
      beginning = false;
      history.length = 0;
      skin = blank;
      seq = 0;
      last = undefined;
      style = "";
    },
    get skin() {
      return skin;
    },
    get seq() {
      return seq;
    },
    remember,
    dab,
    clear() {
      if (skin === blank) return;
      record(true);
      set(blank);
    },
    fill(rgb: number) {
      if (skin === hex(rgb)) return;
      record(true);
      set(hex(rgb));
    },
    undo() {
      beginning = false;
      last = undefined;
      const entry = history.pop();
      if (entry !== undefined)
        set(typeof entry === "number" ? skin.slice(0, entry) : entry);
    },
  };
}
