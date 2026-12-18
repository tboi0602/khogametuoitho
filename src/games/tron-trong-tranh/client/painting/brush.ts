import {
  blank,
  hex,
  encode,
  maxSkin,
  type Sample,
} from "../../logic/paint/skin";
// Brush sizes in the stroke format are thousandths of one model unit.
export const brushRadius = (size: number) => size / 1000;

export function brush() {
  const history: string[] = [];
  let skin = blank,
    seq = 0,
    last: Sample | undefined,
    style = "";
  function remember() {
    last = undefined;
    if (history.at(-1) !== skin) history.push(skin);
    if (history.length > 10) history.shift();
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
    radius = Math.min(80, Math.max(1, Math.round(radius)));
    const header =
      "." +
      pose.toString(17) +
      radius.toString(16).padStart(2, "0") +
      hex(color);
    const gap = last
      ? Math.hypot(last.x - p.x, last.y - p.y, last.z - p.z)
      : Infinity;
    if (gap < Math.max(0.001, radius * 0.00016) && header === style) return;
    const next =
      skin + (gap > 0.085 || header !== style ? header : "") + encode(p);
    if (next.length > maxSkin) return;
    set(next);
    style = header;
    last = p;
  }
  return {
    reset() {history.length=0;skin=blank;seq=0;last=undefined;style="";},
    get skin() {
      return skin;
    },
    get seq() {
      return seq;
    },
    get full() {
      return skin.length > maxSkin - 16;
    },
    remember,
    dab,
    clear() {
      remember();
      set(blank);
    },
    fill(rgb: number) {
      remember();
      set(hex(rgb));
    },
    undo() {
      last = undefined;
      set(history.pop() ?? skin);
    },
  };
}
