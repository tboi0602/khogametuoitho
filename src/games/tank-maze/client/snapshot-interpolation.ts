import { createPredictor } from "../../../core/netcode/predictor";
import { createSnapshotBuffer } from "../../../core/netcode/snapshot-buffer";
import { moveTank } from "../logic/movement";
import type { TankMazeView, TankInput, TankMazeSettings } from "../logic/types";

type Tank = TankMazeView["tanks"][number];

function blend(previous: TankMazeView, current: TankMazeView, alpha: number): TankMazeView {
  if (alpha >= 1) return current;
  const bullets = new Map(previous.bullets.map((bullet) => [bullet.id, bullet]));
  const tanks = new Map(previous.tanks.map((tank) => [tank.playerId, tank]));
  const mix = (old: { x: number; y: number }, next: { x: number; y: number }) => ({ x: old.x + (next.x - old.x) * alpha, y: old.y + (next.y - old.y) * alpha });
  return { ...current,
    tanks: current.tanks.map((tank) => {
      const old = tanks.get(tank.playerId);
      if (!old || !tank.alive || !old.alive || Math.hypot(old.x - tank.x, old.y - tank.y) > 80) return tank;
      const delta = Math.atan2(Math.sin(tank.angle - old.angle), Math.cos(tank.angle - old.angle));
      return { ...tank, ...mix(old, tank), angle: old.angle + delta * alpha };
    }),
    bullets: current.bullets.map((bullet) => {
      const old = bullets.get(bullet.id);
      return old && Math.hypot(old.x - bullet.x, old.y - bullet.y) < 80 ? { ...bullet, ...mix(old, bullet) } : bullet;
    }),
  };
}

/** The guest's picture of the match: others from the shared buffer, its own tank predicted. */
export function createSnapshotInterpolator() {
  const buffer = createSnapshotBuffer<TankMazeView>({
    blend, margin: 0, minDelay: 25, maxDelay: 120,
    continuous: (a, b) => a.matchId === b.matchId && a.round === b.round && a.phase === b.phase,
  });
  const predictor = createPredictor<Tank>({ axes: ["x", "y"], angles: ["angle"], snap: 40 });
  let sampledAt: number | undefined;
  let self: Tank | undefined;
  return {
    /** `lag` is how old, in seconds, the input behind this state is. */
    push(view: TankMazeView, now: number, playerId?: string, lag = 0.14) {
      const last = buffer.latest();
      if (last && (last.matchId !== view.matchId || last.round !== view.round || last.phase !== view.phase)) predictor.reset();
      buffer.push(view, now);
      const mine = view.tanks.find((tank) => tank.playerId === playerId);
      if (mine) predictor.correct(mine, lag);
    },
    sample(now: number, playerId?: string, input?: TankInput | null,
      settings?: Pick<TankMazeSettings, "turnSpeed" | "moveSpeed">): TankMazeView | null {
      const frame = buffer.sample(now);
      const authority = buffer.latest();
      const dt = sampledAt === undefined ? 0 : Math.min(0.05, Math.max(0, (now - sampledAt) / 1000));
      sampledAt = now;
      const mine = authority?.tanks.find((tank) => tank.playerId === playerId);
      if (!frame || !authority || !mine?.alive || !input || !settings || authority.phase !== "playing") {
        predictor.reset();
        self = undefined;
        return frame;
      }
      predictor.step(mine, dt, (body, time) => {
        const next = { ...mine, x: body.x, y: body.y, angle: body.angle };
        moveTank(next, input, authority.maze, settings, time);
        body.x = next.x; body.y = next.y; body.angle = next.angle;
      });
      self = predictor.view(mine);
      return { ...frame, tanks: frame.tanks.map((tank) => tank.playerId === playerId ? self! : tank) };
    },
    /** Where this screen shows its own tank, so the mouse aims from there. */
    self: () => self,
    reset() { buffer.reset(); predictor.reset(); sampledAt = undefined; self = undefined; },
  };
}
