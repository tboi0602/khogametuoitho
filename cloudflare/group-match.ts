import type { Player } from "../src/core/game/contracts";
import { tankMazeRules as maze } from "../src/games/tank-maze/logic/rules";
import { parseRoomRules } from "../src/games/tank-maze/logic/settings";
import { tienLenRules as cards } from "../src/games/tien-len/logic/rules";
import { normalizeSettings as tienLenSettings } from "../src/games/tien-len/logic/settings";
import { forfeitSeat } from "../src/games/tien-len/logic/match";
import { rules as mist } from "../src/games/mist-herd/logic/rules";
import { settings as mistSettings } from "../src/games/mist-herd/logic/settings";
import {
  buildSummary,
  exportSeries,
  type SeriesCarry,
} from "../src/games/mist-herd/logic/scoring";
import { veDoanTuRules as draw } from "../src/games/ve-doan-tu/logic/rules";
import { relayRules as relay } from "../src/games/ve-doan-tu/logic/relay/rules";
import { hasPendingInk } from "../src/games/ve-doan-tu/logic/relay/phases";
import { normalizeSettings as drawSettings } from "../src/games/ve-doan-tu/logic/settings";
import { buildPool } from "../src/games/ve-doan-tu/logic/words/pool";
import type { WordEntry } from "../src/games/ve-doan-tu/logic/words/types";
import { rules as paint, reconcile as paintReconcile } from "../src/games/tron-trong-tranh/logic/rules";
import { settings as paintSettings } from "../src/games/tron-trong-tranh/logic/settings";
import corePack1 from "../public/games/ve-doan-tu/words/doi-thuong-1.cf0f14.json";
import corePack2 from "../public/games/ve-doan-tu/words/doi-thuong-2.6108d2.json";

const DRAW_CATALOG: readonly WordEntry[] = [
  ...(corePack1.words as WordEntry[]),
  ...(corePack2.words as WordEntry[]),
];

export type GroupGame =
  | "tank-maze"
  | "tien-len"
  | "mist-herd"
  | "ve-doan-tu"
  | "tron-trong-tranh";

export function groupSettings(game: GroupGame, raw: unknown) {
  if (game === "tien-len") return tienLenSettings(raw);
  if (game === "mist-herd") return mistSettings(raw);
  if (game === "ve-doan-tu") return drawSettings(raw);
  if (game === "tron-trong-tranh") return paintSettings(raw);
  return parseRoomRules(raw);
}

const AWAY_TURN_MS = 5_000;

export class GroupMatch {
  private readonly state;
  private elapsed = 0;
  private time = 0;
  private absent = new Set<number>();
  private removed = new Set<number>();

  constructor(
    readonly game: GroupGame,
    readonly players: Player[],
    matchId: string,
    raw: unknown,
    previous?: { number: number; winner: string },
    paintRound?: number,
    mistSeries?: SeriesCarry,
    away: readonly number[] = [],
  ) {
    for (const side of away) this.absent.add(side);
    const word = new Uint32Array(1);
    const random = () => crypto.getRandomValues(word)[0] / 2 ** 32;
    const context = { players, matchId, random };
    const connected = () => players.filter((_, i) => !this.absent.has(i));

    if (game === "tien-len") {
      this.state = {
        game,
        value: cards.create({
          ...context,
          settings: {
            now: () => this.time,
            settings: tienLenSettings(raw),
            previous,
            connected,
          },
        }),
      } as const;
    } else if (game === "mist-herd") {
      const cfg = mistSettings(raw);
      const hunterId =
        players.length === 2 && mistSeries?.lastHunterId
          ? players.find((p) => p.id !== mistSeries.lastHunterId)?.id
          : undefined;
      this.state = {
        game,
        value: mist.create({
          ...context,
          settings: {
            config: cfg,
            soloDeer: false,
            map: cfg.map,
            hunterId,
            series: mistSeries,
            connected,
          },
        }),
      } as const;
    } else if (game === "ve-doan-tu") {
      const cfg = drawSettings(raw);
      const pool = buildPool(DRAW_CATALOG, {
        categories: cfg.categories,
        level: cfg.level,
        usedIds: new Set(),
        customWords: cfg.customWords,
        customMode: cfg.customMode,
      });
      const settings = {
        rules: cfg,
        pool: pool.length > 0 ? pool : [...DRAW_CATALOG],
        now: () => this.time,
        connected,
      };
      this.state = cfg.mode !== "classic"
        ? { game: "ve-doan-tu-relay", value: relay.create({ ...context, settings }) } as const
        : { game, value: draw.create({ ...context, settings }) } as const;
    } else if (game === "tron-trong-tranh") {
      const cfg = paintSettings(raw);
      this.state = {
        game,
        value: paint.create({
          ...context,
          settings: {
            ...cfg,
            round: paintRound ?? crypto.getRandomValues(word)[0] % Math.max(1, players.length),
          },
        }),
      } as const;
    } else if (game === "tank-maze") {
      const room = parseRoomRules(raw);
      this.state = {
        game: "tank-maze" as const,
        value: maze.create({
          ...context,
          settings: {
            ...room,
            seed: crypto.getRandomValues(word)[0],
            timedRounds: room.roundSeconds > 0,
          },
        }),
      } as const;
    } else {
      // A game registered with a match room but not added here must not run as another game.
      throw new Error("Chưa có phòng server cho " + String(game));
    }
  }

  get series() {
    return 1;
  }

  get canRestart() {
    if (!this.finished) return false;
    const s=this.state;
    if(s.game==="mist-herd") return mist.getPlayerView(s.value,this.players[0].id).rematch.unanimous;
    if(s.game==="tron-trong-tranh") return !s.value.loungeRequested && this.players.every(p=>s.value.again.has(p.id));
    return true;
  }

  next(matchId:string, settings:unknown, away: readonly number[] = []) {
    const s=this.state;
    const previous=s.game==="tien-len" ? s.value.match.result ?? undefined : undefined;
    const mistSeries =
      s.game === "mist-herd"
        ? exportSeries(
            s.value.summary ?? buildSummary(s.value),
            s.value.series,
            s.value.actors[0]?.owner ?? undefined,
          )
        : undefined;
    return new GroupMatch(this.game,this.players,matchId,settings,previous,
      s.game==="tron-trong-tranh" ? s.value.config.round+1 : undefined,
      mistSeries,
      away);
  }

  get round() {
    const s = this.state;
    if (s.game === "tank-maze") return s.value.round;
    if (s.game === "tien-len") return s.value.match.number;
    if (s.game === "ve-doan-tu") return s.value.round;
    if (s.game === "ve-doan-tu-relay") return s.value.step + 1;
    return 1;
  }

  get finished() {
    const s = this.state;
    if (s.game === "tank-maze") return s.value.phase === "finished";
    if (s.game === "tien-len") return !!s.value.match.result;
    if (s.game === "mist-herd") return !!s.value.winner;
    if (s.game === "ve-doan-tu" || s.game === "ve-doan-tu-relay") return s.value.phase === "final";
    return s.value.phase === "end";
  }

  view(side: number) {
    const s = this.state;
    const id = this.players[side].id;
    if (s.game === "tien-len") return cards.getPlayerView(s.value, id);
    if (s.game === "mist-herd") return mist.getPlayerView(s.value, id);
    if (s.game === "ve-doan-tu") return draw.getPlayerView(s.value, id);
    if (s.game === "ve-doan-tu-relay") return relay.getPlayerView(s.value, id);
    if (s.game === "tron-trong-tranh") return paint.getPlayerView(s.value, id);
    return maze.getPlayerView(s.value, id);
  }

  apply(side: number, raw: unknown, round: number) {
    if (round !== this.round || this.absent.has(side)) return false;
    const s = this.state;
    const id = this.players[side].id;
    // Delivery acknowledgements and resyncs remain valid on the final screen.
    if (s.game === "ve-doan-tu") {
      const action = draw.parseAction(raw);
      if (!action || (this.finished && action.type !== "ack" && action.type !== "resync")) return false;
      return draw.apply(s.value, id, action, this.time);
    }
    // Players may still be downloading the album after the relay ends.
    if (s.game === "ve-doan-tu-relay") {
      const action = relay.parseAction(raw);
      return !!action && relay.apply(s.value, id, action, this.time);
    }
    // Post-game room actions must still reach the host after simulation stops.
    if (s.game === "tron-trong-tranh") {
      const action = paint.parseAction(raw);
      return !!action && paint.apply(s.value, id, action, this.time);
    }
    if(s.game==="mist-herd"){
      const action=mist.parseAction(raw);
      if(!action || (this.finished && action.vote===undefined)) return false;
      return mist.apply(s.value,id,action,this.time);
    }
    if (this.finished) return false;
    if (s.game === "tien-len") {
      const action = cards.parseAction(raw);
      return !!action && cards.apply(s.value, id, action, this.time);
    }
    const action = maze.parseAction(raw);
    return !!action && maze.apply(s.value, id, action, this.time);
  }

  connection(side: number, missing: boolean) {
    if (this.absent.has(side) === missing) return;
    if (missing) this.absent.add(side);
    else this.absent.delete(side);
    const s = this.state;
    if (s.game === "ve-doan-tu") {
      // Send fresh avatar flags even during word selection. A late guesser
      // can score on their very first action, before the next clock tick.
      s.value.scoresRev++;
      const id = this.players[side].id;
      if (!missing && id !== s.value.drawerId && (s.value.phase === "picking" || s.value.phase === "drawing")) {
        s.value.eligibleGuessers.add(id);
      }
    }
    if (!missing) return;
    if (s.game === "tank-maze") {
      const input = s.value.inputs[this.players[side].id];
      Object.assign(input, {
        forward: false,
        backward: false,
        turnLeft: false,
        turnRight: false,
        fire: false,
        skill: false,
        aimAngle: undefined,
      });
    } else if (s.game === "mist-herd") {
      mist.apply(
        s.value,
        this.players[side].id,
        { yaw: 0, pitch: -0.045, forward: 0, side: 0, run: false, jump: false, aim: false, draw: false, call: false, use: false },
        this.time,
      );
    }
  }

  forfeit(side: number) {
    if (this.finished || this.removed.has(side)) return;
    this.connection(side, true);
    this.removed.add(side);
    const s = this.state;
    if (s.game === "tien-len") {
      forfeitSeat(s.value.match, side, s.value.config.settings, this.time);
    } else if (s.game === "ve-doan-tu") {
      if (draw.mode === "turn-based") draw.onDeadline?.(s.value, this.time);
    } else if (s.game === "ve-doan-tu-relay") {
      if (relay.mode === "turn-based") relay.onDeadline?.(s.value, this.time);
    } else if (s.game === "tron-trong-tranh") {
      paintReconcile(
        s.value,
        this.players.filter((_, i) => !this.removed.has(i)),
      );
    } else if (s.game === "mist-herd") {
      // Mist Herd reads connected players automatically via `connected()`
      mist.step(s.value, 1 / 60, this.time);
    } else {
      const active = this.players.filter((_, i) => !this.removed.has(i));
      s.value.tanks[side].alive = false;
      if (active.length === 1) {
        s.value.phase = "finished";
        s.value.result = {
          matchId: s.value.matchId,
          outcome: "completed",
          standings: this.players.map((p, i) => ({
            playerId: p.id,
            rank: this.removed.has(i) ? null : 1,
            status: this.removed.has(i) ? "disconnected" : "finished",
            score: s.value.scores[p.id],
          })),
        };
      }
    }
  }

  step(ms: number) {
    const s = this.state;
    if (this.finished) return;
    if (s.game === "tien-len") {
      this.time += ms;
      // The table never waits on an empty chair: its turn lapses after a moment.
      const match = s.value.match;
      if (this.absent.has(match.turn)) match.deadline = Math.min(match.deadline, this.time + AWAY_TURN_MS);
      if (cards.mode === "turn-based" && this.time >= s.value.match.deadline) {
        cards.onDeadline?.(s.value, this.time);
      }
      return;
    }
    if (s.game === "ve-doan-tu") {
      const { phase, turn, scoresRev, nextLogId, nextHintIdx } = s.value;
      this.time += ms;
      if (draw.mode === "turn-based") {
        draw.onDeadline?.(s.value, this.time);
      }
      return phase !== s.value.phase || turn !== s.value.turn ||
        scoresRev !== s.value.scoresRev || nextLogId !== s.value.nextLogId || nextHintIdx !== s.value.nextHintIdx;
    }
    if (s.game === "ve-doan-tu-relay") {
      const { rev } = s.value;
      this.time += ms;
      if (relay.mode === "turn-based") relay.onDeadline?.(s.value, this.time);
      return rev !== s.value.rev || hasPendingInk(s.value);
    }
    this.elapsed += Math.min(250, ms) * 60;
    while (this.elapsed >= 1000 && !this.finished) {
      this.elapsed -= 1000;
      this.time += 1000 / 60;
      if (s.game === "tank-maze") {
        maze.step(s.value, 1 / 60, this.time);
        for (const side of this.removed) s.value.tanks[side].alive = false;
      } else if (s.game === "mist-herd") {
        mist.step(s.value, 1 / 60, this.time);
      } else if (s.game === "tron-trong-tranh") {
        paint.step(s.value, 1 / 60, this.time);
      }
    }
  }
}
