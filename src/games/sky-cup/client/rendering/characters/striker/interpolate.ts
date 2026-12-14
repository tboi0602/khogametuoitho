import type { Match } from "../../../../logic/rules";
export function createStrikerView() {
  let previous: Match["players"] = [];
  let lastFrame: Match["players"] = [];
  let received = 0;
  return (s: Match, now: number) => {
    if (s.players !== lastFrame) {
      previous = lastFrame;
      lastFrame = s.players;
      received = now;
    }
    // Only remote snapshots replace the array every update. Local state stays live.
    return s.players.map((p, i) => {
      const from = previous[i],
        t = Math.min(1, (now - received) * 0.03);
      if (
        !from ||
        from === p ||
        t >= 1 ||
        s.focus ||
        Math.abs(p.x - from.x) > 40 ||
        Math.abs(p.y - from.y) > 44
      )
        return p;
      return {
        ...p,
        x: from.x + (p.x - from.x) * t,
        y: from.y + (p.y - from.y) * t,
        vx: from.vx + (p.vx - from.vx) * t,
      };
    });
  };
}
