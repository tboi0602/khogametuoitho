import type { Player } from "../src/core/game/contracts";
import { rules as chaos } from "../src/games/chaos-world/logic/rules";
import { idle } from "../src/games/chaos-world/logic/model";
import { normalize } from "../src/games/chaos-world/logic/settings";
import { tankMazeRules as maze } from "../src/games/tank-maze/logic/rules";
import { parseRoomRules } from "../src/games/tank-maze/logic/settings";
import { tienLenRules as cards } from "../src/games/tien-len/logic/rules";
import { normalizeSettings } from "../src/games/tien-len/logic/settings";
import { forfeitSeat } from "../src/games/tien-len/logic/match";

export type GroupGame = "tank-maze"|"chaos-world"|"tien-len";
export function groupSettings(game:GroupGame, raw:unknown) {
  if(game==="tien-len") return normalizeSettings(raw);
  if(game==="chaos-world") return normalize(raw);
  return parseRoomRules(raw);
}

export class GroupMatch {
  private readonly state;
  private elapsed=0;
  private time=0;
  private absent=new Set<number>();
  private removed=new Set<number>();
  constructor(readonly game:GroupGame,readonly players:Player[],matchId:string,raw:unknown,
    previous?:{number:number;winner:string}) {
    const word=new Uint32Array(1);
    const context={players,matchId,random:()=>crypto.getRandomValues(word)[0]/2**32};
    const room=parseRoomRules(game==="tank-maze"?raw:undefined);
    this.state=game==="tien-len" ? {game,value:cards.create({...context,settings:{
      now:()=>this.time,settings:normalizeSettings(raw),previous,
      connected:()=>players.filter((_,i)=>!this.absent.has(i))
    }})} as const : game==="chaos-world" ? {game,value:chaos.create({...context,settings:normalize(raw)})} as const :
      {game,value:maze.create({...context,settings:{...room,seed:crypto.getRandomValues(word)[0],timedRounds:room.roundSeconds>0}})} as const;
  }
  get series(){return 1;}
  get round(){
    const s=this.state;
    return s.game==="tank-maze"?s.value.round:s.game==="tien-len"?s.value.match.number:1;
  }
  get finished(){
    const s=this.state;
    return s.game==="tank-maze"?s.value.phase==="finished":s.game==="tien-len"?!!s.value.match.result:s.value.ended;
  }
  view(side:number){
    const s=this.state,id=this.players[side].id;
    if(s.game==="tien-len")return cards.getPlayerView(s.value,id);
    if(s.game==="tank-maze")return maze.getPlayerView(s.value,id);
    return chaos.getPlayerView(s.value,id);
  }
  apply(side:number,raw:unknown,round:number){
    if(this.finished || round!==this.round || this.absent.has(side))return false;
    const s=this.state,id=this.players[side].id;
    if(s.game==="tien-len"){
      const action=cards.parseAction(raw);
      return !!action && cards.apply(s.value,id,action,this.time);
    }
    if(s.game==="tank-maze"){
      const action=maze.parseAction(raw);
      return !!action && maze.apply(s.value,id,action,this.time);
    }
    const action=chaos.parseAction(raw);
    return !!action && chaos.apply(s.value,id,action,this.time);
  }
  connection(side:number,missing:boolean){
    if(!missing){this.absent.delete(side);return;}
    if(this.absent.has(side))return;
    this.absent.add(side);
    const s=this.state;
    if(s.game==="tank-maze"){
      const input=s.value.inputs[this.players[side].id];
      Object.assign(input,{forward:false,backward:false,turnLeft:false,turnRight:false,fire:false,skill:false,aimAngle:undefined});
    }else if(s.game==="chaos-world"){
      const fighter=s.value.fighters[side];
      fighter.input={...idle};
      fighter.presses={...idle};
    }
  }
  forfeit(side:number){
    if(this.finished || this.removed.has(side))return;
    this.connection(side,true);
    this.removed.add(side);
    const s=this.state;
    if(s.game==="tien-len"){
      forfeitSeat(s.value.match,side,s.value.config.settings,this.time);
    }else if(s.game==="chaos-world"){
      s.value.fighters[side].hp=0;
      chaos.step(s.value,0,this.time);
    }else{
      const active=this.players.filter((_,i)=>!this.removed.has(i));
      s.value.tanks[side].alive=false;
      if(active.length===1){
        s.value.phase="finished";
        s.value.result={matchId:s.value.matchId,outcome:"completed",standings:this.players.map((p,i)=>({
          playerId:p.id,rank:this.removed.has(i)?null:1,status:this.removed.has(i)?"disconnected":"finished",score:s.value.scores[p.id]
        }))};
      }
    }
  }
  step(ms:number){
    const s=this.state;
    if(this.finished)return;
    if(s.game==="tien-len"){
      if(this.absent.has(s.value.match.turn))return;
      this.time+=ms;
      if(cards.mode==="turn-based" && this.time>=s.value.match.deadline)cards.onDeadline?.(s.value,this.time);
      return;
    }
    this.elapsed+=Math.min(250,ms)*60;
    while(this.elapsed>=1000 && !this.finished){
      this.elapsed-=1000;
      this.time+=1000/60;
      if(s.game==="tank-maze"){
        maze.step(s.value,1/60,this.time);
        for(const side of this.removed)s.value.tanks[side].alive=false;
      }else chaos.step(s.value,1/60,this.time);
    }
    if(s.game==="chaos-world" && s.value.ended)s.value.rematchBlocked=true;
  }
}
