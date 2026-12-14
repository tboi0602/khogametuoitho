import { createStrikerView } from "./characters/striker/interpolate";
import { aura, camera } from "./effects/special";
import { focusTime, skills } from "../../logic/shots";
import { surface } from "../../logic/pitch";
import type { Match } from "../../logic/rules";
import { pitch, goalPosts } from "./arena/pitch";
import { drawStriker } from "./characters/striker/draw";
import { drawBall } from "./effects/ball";
import { scoreboard } from "./score";

export function renderer(c: CanvasRenderingContext2D, names: string[]) {
  const [bg, boot, sheet, blue, red, ...icons] = [
    "day",
    "boot",
    "burst",
    "blue",
    "red",
    ...skills.map((s) => s.icon),
  ].map((file) => {
    const image = new Image();
    image.src = "/games/sky-cup/" + file + ".webp";
    return image;
  });
  let clock = 0,
    last = performance.now();
  const strikerView = createStrikerView();
  return (s: Match) => {
    const now = performance.now();
    if (!s.focus) clock += Math.min(0.05, (now - last) / 1000);
    last = now;
    const players = strikerView(s, now);
    c.setTransform(c.canvas.width / 960, 0, 0, c.canvas.height / 540, 0, 0);
    c.save();
    camera(c, s);
    pitch(c, bg);
    for (const p of [...players, s.ball]) {
      c.beginPath();
      c.ellipse(p.x, surface(p.x) + 3, p === s.ball ? 17 : 32, 6, 0, 0, 7);
      c.fillStyle = "#00293266";
      c.fill();
    }
    aura(c, s, sheet, icons);
    players.forEach((p, i) =>
      drawStriker(
        c,
        p,
        i,
        i ? red : blue,
        boot,
        s.focus && i === s.caster ? 1 - s.focus / focusTime : 0,
        clock,
        s.goal === i || s.winner === i,
      ),
    );
    drawBall(c, s.ball);
    goalPosts(c);
    c.restore();
    scoreboard(c, s, names, icons);
  };
}
