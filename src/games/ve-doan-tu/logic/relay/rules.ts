import type { GameRules, PlayerId } from "@/core/game/contracts";
import { parseOp, type Op } from "../canvas-ops";
import type { RuntimeSettings } from "../types";
import { drawChoices, entryId } from "../words/pool";
import { confirmDelivery, drawingDeltas, drawingId, partsAbove } from "./delivery";
import { appendOp } from "./ink-log";
import {
  advanceIfReady,
  advanceRecap,
  finishMatch,
  isConnected,
  promptFor,
  startStep,
  SUBMIT_GRACE_MS,
  tick,
} from "./phases";
import { planFor } from "./rotation";
import type { RecapChain, RelayAction, RelayState, RelayView } from "./types";

export const MAX_TEXT_LEN = 40;
export const MAX_OPS_PER_MESSAGE = 24;
const SUGGESTION_COUNT = 3;
const MAX_HAVE_ITEMS = 60;

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export const cleanText = (raw: string) => raw.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_LEN).trim();

function leaderOf(state: RelayState): PlayerId {
  return (state.players.find((p) => isConnected(state, p.id)) ?? state.players[0])?.id ?? "";
}

function revealedChains(state: RelayState): RecapChain[] {
  const all = state.phase === "final";
  const last = all ? state.chains.length : state.recap.chain + 1;
  return state.chains.slice(0, last).map((chain, c) => ({
    ownerId: chain.ownerId,
    entries: chain.entries
      .slice(0, all || c < state.recap.chain ? undefined : state.recap.shown)
      .map((entry, e) => entry.kind === "text"
        ? { ...entry }
        : { kind: "drawing", playerId: entry.playerId, id: drawingId(c, e), total: entry.ink.ops.length }),
  }));
}

export const relayRules: GameRules<RelayState, RelayAction, RelayView, RuntimeSettings> = {
  mode: "turn-based",

  create({ matchId, players, settings, random }) {
    const sorted = [...players].sort((a, b) => a.seat - b.seat);
    const used = new Set<string>();
    const suggestions: Record<PlayerId, string[]> = {};
    for (const player of sorted) {
      let picked = drawChoices(settings.pool, SUGGESTION_COUNT, random, used);
      // Small custom banks may repeat between players, but never run dry.
      if (!picked.length) picked = drawChoices(settings.pool, SUGGESTION_COUNT, random);
      for (const entry of picked) used.add(entryId(entry));
      suggestions[player.id] = picked.length ? picked.map((entry) => entry.t) : ["con mèo"];
    }
    const state: RelayState = {
      matchId,
      players: sorted,
      rules: settings.rules,
      plan: planFor(settings.rules, sorted.length),
      now: settings.now,
      connected: settings.connected,
      phase: "write",
      step: 0,
      phaseEndsAt: null,
      chains: sorted.map((p) => ({ ownerId: p.id, entries: [] })),
      suggestions,
      texts: {},
      inks: {},
      submitted: new Set(),
      recap: { chain: 0, shown: 0 },
      delivered: {},
      awaySince: {},
      rev: 0,
      abortedReason: null,
    };
    startStep(state, 0, settings.now());
    return state;
  },

  parseAction(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const v = raw as Record<string, unknown>;
    if (v.type === "finish") return { type: "finish" };
    if (v.type === "next") {
      return isCount(v.chain) && isCount(v.shown) ? { type: "next", chain: v.chain, shown: v.shown } : null;
    }
    if (v.type === "have") {
      if (!Array.isArray(v.items) || !v.items.length || v.items.length > MAX_HAVE_ITEMS) return null;
      const items: [string, number][] = [];
      for (const item of v.items) {
        if (!Array.isArray(item) || typeof item[0] !== "string" || !/^\d{1,2}:\d{1,2}$/.test(item[0]) || !isCount(item[1])) return null;
        items.push([item[0], item[1]]);
      }
      return { type: "have", items };
    }
    if (!isCount(v.step)) return null;
    if (v.type === "text") {
      const text = typeof v.text === "string" ? cleanText(v.text) : "";
      return text ? { type: "text", step: v.step, text } : null;
    }
    if (v.type === "ink-done") return isCount(v.total) ? { type: "ink-done", step: v.step, total: v.total } : null;
    if (v.type === "ink") {
      if (!isCount(v.base) || !Array.isArray(v.ops) || !v.ops.length || v.ops.length > MAX_OPS_PER_MESSAGE) return null;
      const ops: Op[] = [];
      for (const item of v.ops) {
        const op = parseOp(item);
        if (!op) return null;
        ops.push(op);
      }
      return { type: "ink", step: v.step, base: v.base, ops };
    }
    return null;
  },

  apply(state, playerId, action, nowMs) {
    if (!state.players.some((p) => p.id === playerId)) return false;

    if (action.type === "have") {
      const missing = confirmDelivery(state, playerId, action.items);
      // The clock keeps delivering until the end; afterwards each request does.
      return missing && state.phase === "final";
    }
    if (action.type === "next" || action.type === "finish") {
      if (state.phase !== "recap" || playerId !== leaderOf(state)) return false;
      if (action.type === "finish") finishMatch(state);
      else if (action.chain !== state.recap.chain || action.shown !== state.recap.shown) return false;
      else advanceRecap(state, nowMs);
      return true;
    }

    if (action.step !== state.step || state.submitted.has(playerId)) return false;
    if (action.type === "text") {
      if (state.phase !== "write" && state.phase !== "guess") return false;
      state.texts[playerId] = action.text;
    } else {
      if (state.phase !== "draw") return false;
      const ink = state.inks[playerId];
      if (action.type === "ink") {
        if (action.base > ink.ops.length) return false;
        for (const op of action.ops.slice(ink.ops.length - action.base)) {
          if (!appendOp(ink, op)) break;
        }
        // Nobody watches these drawings live: regular snapshots carry the count.
        return false;
      }
      if (action.total !== ink.ops.length) return false;
    }
    state.submitted.add(playerId);
    state.rev++;
    advanceIfReady(state, nowMs);
    return true;
  },

  getNextDeadline(state) {
    return state.phaseEndsAt;
  },

  onDeadline: tick,

  getPlayerView(state, playerId) {
    const seat = state.players.findIndex((p) => p.id === playerId);
    const playing = state.phase !== "recap" && state.phase !== "final";
    const chain = seat < 0 ? -1 : state.plan.notebookAt(seat, state.step);
    const source = state.phase === "guess" && chain >= 0 ? state.chains[chain].entries[state.step - 1] : undefined;
    const left = state.phaseEndsAt === null
      ? null
      : state.phaseEndsAt - state.now() - (playing ? SUBMIT_GRACE_MS : 0);
    const stitching = state.phase === "draw" && state.rules.mode === "stitch";
    return {
      matchId: state.matchId,
      mode: state.rules.mode,
      phase: state.phase,
      step: state.step,
      steps: state.plan.steps,
      endsInMs: left === null ? null : Math.max(0, Math.round(left)),
      leaderId: leaderOf(state),
      players: state.players.map((p) => ({
        id: p.id,
        name: p.name,
        seat: p.seat,
        connected: isConnected(state, p.id),
        done: state.submitted.has(p.id),
      })),
      submitted: state.submitted.has(playerId),
      suggestions: state.phase === "write" ? state.suggestions[playerId] ?? [] : [],
      prompt: state.phase === "draw" && chain >= 0 ? promptFor(state, chain) : null,
      picture: source?.kind === "drawing"
        ? { id: drawingId(chain, state.step - 1), total: source.ink.ops.length }
        : null,
      above: stitching && chain >= 0 && state.step > 1
        ? partsAbove(state, chain).map(({ id, ink }) => ({ id, total: ink.ops.length }))
        : null,
      inkCount: state.phase === "draw" ? state.inks[playerId]?.ops.length ?? 0 : 0,
      recap: playing ? null : {
        ...state.recap,
        entries: state.chains[state.recap.chain]?.entries.length ?? 0,
        chains: revealedChains(state),
      },
      drawings: drawingDeltas(state, playerId),
      abortedReason: state.abortedReason,
    };
  },

  getResult(state) {
    if (state.phase !== "final") return null;
    return {
      matchId: state.matchId,
      outcome: state.abortedReason ? "aborted" : "completed",
      standings: state.players.map((p) => ({
        playerId: p.id,
        rank: null,
        status: isConnected(state, p.id) ? "finished" : "disconnected",
      })),
      ...(state.abortedReason && { reason: state.abortedReason }),
    };
  },
};
