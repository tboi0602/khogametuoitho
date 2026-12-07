import type {DuelPlayer,DuelState} from "./types";
import {GARBAGE_DELAY,MAX_PENDING,pendingRows} from "./garbage";

export const TARGETING_GRACE=2, PRESSURE_DECAY=8, ATTACK_PACKET=4;
export function isAlive(actor:DuelPlayer) {
  return !actor.withdrawn && !actor.eliminated && actor.game.status!=="lost";
}
// Recent accepted damage decays with an 8-second time constant. Count queued
// damage too; cancelling a packet must not immediately erase targeting grace.
function pressure(state:DuelState,actor:DuelPlayer) {
  return actor.targetingLoad*Math.exp(-Math.max(0,state.clock-actor.targetedAt)/PRESSURE_DECAY)+pendingRows(actor.pending);
}
export function resolveTarget(state:DuelState,actor:DuelPlayer):DuelPlayer|undefined {
  const eligible=state.players.filter(other=>other!==actor&&isAlive(other)&&other.disconnectedAt===null&&pendingRows(other.pending)<MAX_PENDING);
  const rested=eligible.filter(other=>state.clock-other.targetedAt>=TARGETING_GRACE);
  const pool=rested.length ? rested : eligible;
  if(!pool.length) return;
  const lowest=Math.min(...pool.map(other=>pressure(state,other)));
  const ties=pool.filter(other=>Math.abs(pressure(state,other)-lowest)<1e-9);
  state.garbageRng=(Math.imul(state.garbageRng,1664525)+1013904223)>>>0;
  return ties[Math.floor(state.garbageRng/4294967296*ties.length)];
}
export function distributeAttack(state:DuelState,actor:DuelPlayer,rows:number) {
  if(!isAlive(actor)) return;
  while(rows>0) {
    const recipient=resolveTarget(state,actor);
    if(!recipient) break;
    const accepted=Math.min(rows,ATTACK_PACKET,MAX_PENDING-pendingRows(recipient.pending));
    const elapsed=Math.max(0,state.clock-recipient.targetedAt);
    recipient.targetingLoad=recipient.targetingLoad*Math.exp(-elapsed/PRESSURE_DECAY)+accepted;
    recipient.targetedAt=state.clock;
    state.garbageRng=(Math.imul(state.garbageRng,1664525)+1013904223)>>>0;
    recipient.pending.push({rows:accepted,hole:Math.floor(state.garbageRng/4294967296*10),readyAt:state.clock+GARBAGE_DELAY});
    actor.sent+=accepted;actor.targetId=recipient.player.id;rows-=accepted;
  }
}
export function refreshTargets(state:DuelState) {
  for(const actor of state.players) if(!isAlive(actor)||!state.players.some(other=>other.player.id===actor.targetId&&isAlive(other)&&other.disconnectedAt===null)) actor.targetId=null;
}
