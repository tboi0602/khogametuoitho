import { poses } from "../../logic/doll";

export const sectors = 8;
export const pages = Math.ceil((poses.length - 1) / sectors);
export function poseWheel() {
  let x = 0,
    y = 0,
    page = 0;
  return {
    open(current: number) {
      x = y = 0;
      page = Math.floor(Math.max(0, current - 1) / sectors);
    },
    next(delta = 1) {
      page = (page + pages + delta) % pages;
    },
    move(dx: number, dy: number, absolute = false) {
      x = absolute ? dx : x + dx;
      y = absolute ? dy : y + dy;
      const k = Math.max(1, Math.hypot(x, y) / 112);
      x /= k;
      y /= k;
    },
    get page() {
      return page;
    },
    get selection() {
      if (Math.hypot(x, y) < 24) return 0;
      const angle = Math.atan2(x, -y);
      const index =
        (Math.round((angle * sectors) / (2 * Math.PI)) + sectors) % sectors;
      return 1 + index + page * sectors;
    },
  };
}
