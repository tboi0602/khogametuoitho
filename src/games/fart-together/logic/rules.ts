import type { CreateContext, GameResult, RealtimeGameRules } from "@/core/game/contracts";
import { getCourse } from "./maps";
import { GAS_MAX, raftRadiusForPlayers, respawnAtCheckpoint, stepPhysics, wrapAngle } from "./physics";
import { parseRoomRules } from "./settings";
import type { FartTogetherSettings, FartTogetherState, FartTogetherView, HippoSkinId, PlayerInput } from "./types";

const SKINS: readonly HippoSkinId[] = ["pink", "mint", "lavender", "lemon", "sky", "peach", "berry", "matcha"];

function maxHpForDifficulty(difficulty: FartTogetherSettings["difficulty"]): number {
  if (difficulty === "nightmare") return 1;
  if (difficulty === "hard") return 2;
  return 3;
}

export const fartTogetherRules: RealtimeGameRules<FartTogetherState, PlayerInput, FartTogetherView, FartTogetherSettings> = {
  mode: "realtime",

  create(context: CreateContext<FartTogetherSettings>): FartTogetherState {
    const parsed = parseRoomRules(context.settings);
    const course = getCourse(parsed.course);
    const startCp = course.checkpoints[0];
    const maxHp = maxHpForDifficulty(parsed.difficulty);
    const count = Math.max(1, context.players.length);
    const raftRadius = raftRadiusForPlayers(count);

    const hippos = context.players.map((player, index) => {
      const arcSpan = Math.min(Math.PI * 1.65, 0.52 * (count - 1));
      const spread = count === 1 ? 0 : ((index / (count - 1)) - 0.5) * arcSpan;
      const localAngle = Math.PI + spread;
      return {
        playerId: player.id,
        name: player.name,
        seat: player.seat,
        skin: SKINS[player.seat % SKINS.length],
        localAngle,
        worldAngle: wrapAngle(startCp.heading + localAngle),
        moveDir: 0 as const,
        gas: GAS_MAX,
        strain: 0,
        farting: false,
        fartPower: 0,
        stun: 0,
        slapCooldown: 0,
        slapAnim: 0,
        poopAnim: 0,
        lastBurstAt: -10,
        farts: 0,
        syncs: 0,
        poops: 0,
        slaps: 0,
      };
    });

    const state: FartTogetherState = {
      matchId: context.matchId,
      seed: context.settings.seed ?? 1,
      settings: parsed,
      course,
      phase: "countdown",
      elapsed: 0,
      countdown: 2.2,
      respawnTimer: 0,
      raft: {
        x: startCp.x,
        y: startCp.y,
        vx: 0,
        vy: 0,
        angle: startCp.heading,
        omega: 0,
        radius: raftRadius,
        hp: maxHp,
        maxHp,
        invuln: 0,
        squash: 0,
        squashAngle: 0,
        poopSlow: 0,
        turboTime: 0,
      },
      hippos,
      inputs: {},
      prevFart: {},
      prevSlap: {},
      progress: startCp.progress,
      bestProgress: startCp.progress,
      checkpointIndex: 0,
      deaths: 0,
      syncCount: 0,
      lastSyncAt: -10,
      takenChilis: [],
      croc: { active: false, zoneId: "", x: startCp.x, y: startCp.y, angle: startCp.heading, biteCooldown: 0, snapAnim: 0, tailPhase: 0 },
      poops: [],
      events: [],
      nextEventId: 1,
      nextPoopId: 1,
      geyserCooldown: 0,
      netForceX: 0,
      netForceY: 0,
      netTorque: 0,
      finishTime: null,
      crocBites: 0,
    };

    respawnAtCheckpoint(state);
    state.raft.invuln = 0;
    return state;
  },

  parseAction(raw: unknown): PlayerInput | null {
    if (!raw || typeof raw !== "object") return null;
    const value = raw as Record<string, unknown>;
    const move = value.move === -1 || value.move === 0 || value.move === 1 ? value.move : null;
    if (move === null || typeof value.fart !== "boolean" || typeof value.slap !== "boolean") return null;
    const seq = typeof value.seq === "number" && Number.isFinite(value.seq) ? value.seq : 0;
    return { move, fart: value.fart, slap: value.slap, seq };
  },

  apply(state, playerId, action): boolean {
    if (!state.hippos.some((h) => h.playerId === playerId)) return false;
    const prev = state.inputs[playerId];
    if (prev && action.seq > 0 && action.seq < prev.seq) return false;
    state.inputs[playerId] = action;
    return true;
  },

  step(state, fixedDtSeconds): void {
    stepPhysics(state, fixedDtSeconds);
  },

  getPlayerView(state): FartTogetherView {
    return {
      matchId: state.matchId,
      seed: state.seed,
      courseId: state.course.id,
      difficulty: state.settings.difficulty,
      slapEnabled: state.settings.slapEnabled,
      phase: state.phase,
      elapsed: state.elapsed,
      countdown: state.countdown,
      respawnTimer: state.respawnTimer,
      raft: { ...state.raft },
      hippos: state.hippos.map((h) => ({
        playerId: h.playerId,
        name: h.name,
        seat: h.seat,
        skin: h.skin,
        localAngle: h.localAngle,
        worldAngle: h.worldAngle,
        moveDir: h.moveDir,
        gas: h.gas,
        strain: h.strain,
        farting: h.farting,
        fartPower: h.fartPower,
        stun: h.stun,
        slapAnim: h.slapAnim,
        poopAnim: h.poopAnim,
        farts: h.farts,
        syncs: h.syncs,
        poops: h.poops,
        slaps: h.slaps,
      })),
      progress: state.progress,
      checkpointIndex: state.checkpointIndex,
      checkpointTotal: Math.max(0, state.course.checkpoints.length - 1),
      deaths: state.deaths,
      syncCount: state.syncCount,
      takenChilis: [...state.takenChilis],
      croc: { ...state.croc },
      poops: state.poops.map((p) => ({ ...p })),
      events: state.events.map((e) => ({ ...e })),
      netForceX: state.netForceX,
      netForceY: state.netForceY,
      netTorque: state.netTorque,
      finishTime: state.finishTime,
      crocBites: state.crocBites,
    };
  },

  getResult(state): GameResult | null {
    if (state.phase !== "finished") return null;
    return {
      matchId: state.matchId,
      outcome: "completed",
      standings: state.hippos.map((h) => ({
        playerId: h.playerId,
        rank: 1,
        score: h.farts + h.syncs * 5,
        status: "finished",
      })),
    };
  },
};
