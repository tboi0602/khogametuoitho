import type { GameRules, PlayerId } from "@/core/game/contracts";
import { assignLines, seededRandom } from "./assign";
import { FILE_KEY, normalizePack, packProblems } from "./pack";
import type { DubAction, DubSettings, DubState, DubView } from "./types";

const emptyPack = { video: null, language: null, roles: [], lines: [] };

function stopShow(state: DubState) {
  state.show = { playing: false, at: 0, big: false, seq: state.show.seq + 1 };
}

function clearRound(state: DubState) {
  state.assignment = {};
  state.roleOwners = {};
  state.takes = {};
  stopShow(state);
}

export const allRecorded = (state: Pick<DubState, "lines" | "takes">) =>
  state.lines.length > 0 && state.lines.every(line => !!state.takes[line.id]);

export const longTiengRules: GameRules<DubState, DubAction, DubView, DubSettings> = {
  mode: "turn-based",
  create({ matchId, players, settings, random }) {
    const hostId = players.some(p => p.id === settings?.hostId) ? settings.hostId : players[0]?.id ?? "";
    return {
      matchId, players: [...players], hostId, seed: Math.floor(random() * 2 ** 31), round: 1,
      phase: "pack", status: "", ...emptyPack, assignment: {}, roleOwners: {}, takes: {},
      show: { playing: false, at: 0, big: false, seq: 0 },
    };
  },
  parseAction(raw) {
    if (!raw || typeof raw !== "object") return null;
    const a = raw as Record<string, unknown>;
    switch (a.type) {
      case "status": return typeof a.text === "string" ? { type: "status", text: a.text.slice(0, 120) } : null;
      case "pack": { const pack = normalizePack(a.pack); return pack ? { type: "pack", pack } : null; }
      case "take": {
        if (typeof a.lineId !== "string" || typeof a.key !== "string" || !FILE_KEY.test(a.key) || !a.key.includes("/take-")) return null;
        if (typeof a.offset !== "number" || !Number.isFinite(a.offset) || Math.abs(a.offset) > 5) return null;
        if (typeof a.duration !== "number" || !Number.isFinite(a.duration) || a.duration <= 0 || a.duration > 60) return null;
        return { type: "take", lineId: a.lineId, key: a.key, offset: a.offset, duration: a.duration };
      }
      case "drop": return typeof a.playerId === "string" ? { type: "drop", playerId: a.playerId } : null;
      case "start": case "finish": case "reopen": case "again": case "newClip": return { type: a.type };
      case "show":
        if (typeof a.playing !== "boolean" || typeof a.big !== "boolean" || typeof a.at !== "number" || !Number.isFinite(a.at) || a.at < 0 || a.at > 600) return null;
        return { type: "show", playing: a.playing, at: Math.round(a.at * 1000) / 1000, big: a.big };
      default: return null;
    }
  },
  apply(state, playerId: PlayerId, action) {
    if (!state.players.some(p => p.id === playerId)) return false;
    const host = playerId === state.hostId;
    if (action.type === "take") {
      if (state.phase !== "record" || state.assignment[action.lineId] !== playerId) return false;
      const version = (state.takes[action.lineId]?.version ?? 0) + 1;
      state.takes[action.lineId] = { key: action.key, offset: Math.round(action.offset * 1000) / 1000, duration: Math.round(action.duration * 1000) / 1000, by: playerId, version };
      return true;
    }
    if (!host) return false;
    switch (action.type) {
      case "status":
        if (state.phase !== "pack") return false;
        state.status = action.text;
        return true;
      case "pack":
        if (state.phase !== "pack") return false;
        Object.assign(state, action.pack);
        return true;
      case "start": {
        if (state.phase !== "pack" || packProblems(state, state.players.length).length) return false;
        const random = seededRandom(state.seed + state.round * 7919);
        const dealt = assignLines(state.lines, state.roles, state.players.map(p => p.id), random);
        state.assignment = dealt.assignment;
        state.roleOwners = dealt.roleOwners;
        state.takes = {};
        state.status = "";
        state.phase = "record";
        return true;
      }
      case "drop": {
        // Someone left mid-recording: their lines still waiting go to whoever has the fewest.
        if (state.phase !== "record" || action.playerId === state.hostId || !state.players.some(p => p.id === action.playerId)) return false;
        state.players = state.players.filter(p => p.id !== action.playerId);
        const load = (id: PlayerId) => Object.values(state.assignment).filter(owner => owner === id).length;
        for (const line of state.lines) {
          if (state.assignment[line.id] !== action.playerId) continue;
          if (state.takes[line.id]) continue;
          const sharers = (state.roleOwners[line.role] ?? []).filter(id => id !== action.playerId);
          const pool = sharers.length ? sharers : state.players.map(p => p.id);
          const next = [...pool].sort((a, b) => load(a) - load(b))[0];
          state.assignment[line.id] = next;
        }
        for (const [role, owners] of Object.entries(state.roleOwners)) {
          const kept = owners.filter(id => id !== action.playerId);
          state.roleOwners[role] = kept.length ? kept : [...new Set(state.lines.filter(l => l.role === role).map(l => state.assignment[l.id]))];
        }
        return true;
      }
      case "finish":
        if (state.phase !== "record" || !allRecorded(state)) return false;
        state.phase = "result";
        stopShow(state);
        return true;
      case "reopen":
        if (state.phase !== "result") return false;
        state.phase = "record";
        stopShow(state);
        return true;
      case "show":
        if (state.phase !== "result") return false;
        state.show = { playing: action.playing, at: action.at, big: action.big, seq: state.show.seq + 1 };
        return true;
      case "again":
        if (state.phase === "pack") return false;
        clearRound(state);
        state.round++;
        state.phase = "pack";
        return true;
      case "newClip":
        if (state.phase === "pack" && !state.video) return false;
        clearRound(state);
        Object.assign(state, emptyPack);
        state.round++;
        state.phase = "pack";
        return true;
    }
  },
  getPlayerView(state) {
    const { seed: _seed, players, ...rest } = state;
    void _seed;
    return structuredClone({ ...rest, players: [...players] });
  },
  getResult(state) {
    if (state.phase !== "result") return null;
    return {
      matchId: state.matchId, outcome: "completed",
      standings: state.players.map(p => ({ playerId: p.id, rank: null, status: "finished" as const })),
    };
  },
};
