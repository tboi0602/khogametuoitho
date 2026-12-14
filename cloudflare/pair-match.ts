import { isTankCharacter } from "../src/games/tank-maze/client/rendering/characters/tank/characters";
import type { Player } from "../src/core/game/contracts";
import { caroRules } from "../src/games/caro/logic/rules";
import { duelRules } from "../src/games/block-duel/logic/versus/rules";
import { COUNTDOWN, eliminate, tryRematch } from "../src/games/block-duel/logic/versus/match-flow";

export type PairGame = "caro" | "block-duel";

export function parseRoster(value: unknown, max=2): Player[] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > max) return null;
  const players: Player[] = [];
  for (const p of value) {
    if (!p || players.some(q=>q.id===p.id) || typeof p.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(p.id) ||
        Object.hasOwn(Object.prototype,p.id) || typeof p.name !== "string" ||
        !p.name.trim() || p.name.length > 64 || p.seat !== players.length) return null;
    players.push({ id:p.id, name:p.name, seat:p.seat, ...(isTankCharacter(p.character)?{character:p.character}:{}) });
  }
  return players;
}

export class PairMatch {
  private readonly state;
  private accumulator = 0;
  constructor(readonly game:PairGame, readonly players:Player[], matchId:string, seed:number) {
    const context={players,matchId,random:Math.random};
    this.state = game==="caro"
      ? {game, value:caroRules.create({...context,settings:{winLength:5}})} as const
      : {game, value:duelRules.create({...context,settings:{seed}})} as const;
  }
  get round(){return this.state.value.round;}
  get finished(){ return this.state.value.phase==="finished"; }
  get series(){ return this.state.game==="caro" ? this.state.value.round : this.state.value.series; }
  view(side:number) {
    const id=this.players[side].id;
    return this.state.game==="caro" ? caroRules.getPlayerView(this.state.value,id)
      : duelRules.getPlayerView(this.state.value,id);
  }
  apply(side:number, raw:unknown, round:number, now:number) {
    const id=this.players[side].id;
    if (round!==this.state.value.round) return false;
    if (this.state.game==="caro") {
      const action=caroRules.parseAction(raw);
      return !!action && caroRules.apply(this.state.value,id,action,now);
    }
    const action=duelRules.parseAction(raw);
    return !!action && duelRules.apply(this.state.value,id,action,now);
  }
  step(elapsedMs:number,now:number) {
    if (this.state.game!=="block-duel" || this.finished) return;
    this.accumulator+=Math.min(250,Math.max(0,elapsedMs))*60;
    while(this.accumulator>=1000){
      duelRules.step(this.state.value,1/60,now);
      this.accumulator-=1000;
    }
  }
  forfeit(side:number,now:number) {
    if(this.finished && this.players.length===2) return;
    if(this.state.game==="caro") {
      const state=this.state.value;
      caroRules.apply(state,this.players[side].id,{type:"surrender",round:state.round},now);
    } else {
      const state=this.state.value;
      const actor=state.players[side];
      actor.disconnectedAt=state.clock;
      if(state.phase==="finished"){tryRematch(state);return;}
      eliminate(state,[actor],true,"disconnect");
      if(state.phase==="loading" && state.players.every(p=>p.withdrawn || p.ready)){
        state.phase="countdown";
        state.nextIn=COUNTDOWN;
      }
    }
  }
}
