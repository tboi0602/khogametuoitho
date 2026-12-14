import { clampPlayer } from "./pitch";
import { focusTime, launch, inRange, strike } from "./shots";
import type { RealtimeGameRules } from "@/core/game/contracts";
import { advance, ledge, bar, kickoff, line, move, radius, striker, width } from "./physics";
import type { Settings } from "./settings";

export type Match = {
  matchId: string;
  settings: Settings;
  players: ReturnType<typeof striker>[];
  ball: ReturnType<typeof kickoff>;
  time: number;
  delay: number;
  goal: number;
  focus: number;
  caster: number;
  flash: number;
  originX: number;
  originY: number;
  winner: number;
  sounds: string[];
  event: number;
};
function play(s: Match, sound: string) {
  // Several collisions and a shot can occur between two network snapshots.
  s.sounds.push(sound);
  if (s.sounds.length > 8) s.sounds.shift();
  s.event++;
}
export const rules: RealtimeGameRules<Match, number, Match, Settings> = {
  mode: "realtime",
  create({ players, matchId, settings }) {
    return {
      matchId,
      settings,
      players: players.map((p, i) => striker(p.id, i ? -1 : 1)),
      ball: kickoff(),
      time: settings.duration,
      delay: 2,
      goal: -1,
      focus: 0,
      caster: 0,
      flash: 0,
      originX: 0,
      originY: 0,
      winner: -1,
      sounds: [],
      event: 0,
    };
  },
  parseAction(raw) {
    return typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw <= 31 ? raw : null;
  },
  apply(s, id, keys) {
    const p = s.players.find((p) => p.id === id);
    if (!p || s.winner >= 0) return false;
    if (!s.delay && !s.focus) p.taps |= keys & ~p.keys;
    p.keys = keys;
    return true;
  },
  step(s, dt) {
    if (s.winner >= 0) return;
    s.flash = Math.max(0, s.flash - dt);
    if (s.focus) {
      s.focus = Math.max(0, s.focus - dt);
      if (!s.focus) {
        const p = s.players[s.caster];
        launch(p, s.ball, p.side === 1 ? width - line : line, s.settings.recharge);
        play(s, "kick");
        s.flash = 0.38;
        s.originX = s.ball.x;
        s.originY = s.ball.y;
        play(s, ["star", "ice", "bolt"][s.ball.element]);
      }
      return;
    }
    if (s.delay) {
      s.delay = Math.max(0, s.delay - dt);
      if (!s.delay) {
        if (s.goal >= 0) {
          s.players = s.players.map((p) => ({
            ...striker(p.id, p.side),
            score: p.score,
            skill: p.skill,
            cooldown: p.cooldown,
            keys: p.keys,
          }));
          s.ball = kickoff();
          s.goal = -1;
        }
        play(s, "whistle");
      }
      return;
    }

    const [a, b] = s.players;
    for (const p of s.players) move(p, dt);
    // Leave space for the ball when the players close around it.
    const trapped =
      (a.x - s.ball.x) * (b.x - s.ball.x) < 0 &&
      Math.abs(s.ball.y - a.y) < 120 &&
      Math.abs(s.ball.y - b.y) < 120;
    const gap = trapped ? 52 : 31;
    if (Math.abs(a.y - b.y) < 100 && Math.abs(a.x - b.x) < gap * 2) {
      const [left, right] = a.x <= b.x ? [a, b] : [b, a];
      const mid = (left.x + right.x) / 2;
      left.x = clampPlayer(mid - gap, left.y);
      right.x = clampPlayer(Math.max(mid + gap, left.x + 2 * gap), right.y);
      left.x = clampPlayer(Math.min(left.x, right.x - 2 * gap), left.y);
    }
    for (const [i, p] of s.players.entries()) {
      if (!inRange(p, s.ball)) continue;
      if (p.power) {
        s.focus = focusTime;
        s.caster = i;
        play(s, "focus");
        return;
      }
      strike(p, s.ball);
      play(s, "kick");
      break;
    }
    s.time = Math.max(0, s.time - dt);
    for (let i = 0; i < 3; i++) {
      const sound = advance(s.ball, s.players, dt / 3);
      if (sound) play(s, sound);
      const { x, y } = s.ball;
      if (y > bar + radius && y <= ledge - radius && (x < line - radius || x > width - line + radius)) {
        s.goal = x < line ? 1 : 0;
        s.players[s.goal].score++;
        s.delay = 1.7;
        play(s, "goal");
        break;
      }
    }
    if (Math.max(a.score, b.score) >= s.settings.target || (!s.time && a.score !== b.score)) {
      s.winner = a.score > b.score ? 0 : 1;
      play(s, "victory");
    }
  },
  getPlayerView: (s) => s,
  getResult: (s) =>
    s.winner < 0
      ? null
      : {
          matchId: s.matchId,
          outcome: "completed",
          standings: s.players.map((p, i) => ({
            playerId: p.id,
            score: p.score,
            rank: i === s.winner ? 1 : 2,
            status: "finished",
          })),
        },
};
