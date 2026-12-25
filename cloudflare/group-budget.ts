import { DisconnectBudget, silence } from "../src/core/network/reconnect";

/** A match with nobody connected for this long is cleared away. */
export const ABANDONED_MS = 10 * 60_000;

// A room match never pauses, forfeits or removes a seat. A silent seat is only
// marked missing, so the game can pass it over until its player returns.
export class GroupBudget extends DisconnectBudget {
  constructor(count:number, silenceMs=silence){
    super(silenceMs);
    while(this.seats.length<count)this.seats.push({last:0,left:this.seats[0].left,missing:false});
  }
  override get paused(){return false;}
  override check(now:number){
    for(const s of this.seats) if(now-s.last>=this.silenceMs)s.missing=true;
    if(this.seats.every(s=>s.missing && now-s.last>=ABANDONED_MS))this.result="cancel";
  }
  override signal(side:number,now:number){
    this.check(now);
    if(this.result===undefined)Object.assign(this.seats[side],{missing:false,last:now});
  }
}
