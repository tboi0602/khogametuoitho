import { budget, DisconnectBudget, silence } from "../src/core/network/reconnect";

// Multi-seat rooms keep running while a seat is missing. Unlike a duel,
// a successful reconnect starts a fresh grace period for the next outage.
export class GroupBudget extends DisconnectBudget {
  readonly removed=new Set<number>();
  constructor(count:number, silenceMs=silence){
    super(silenceMs);
    while(this.seats.length<count)this.seats.push({last:0,left:budget,missing:false});
  }
  override get paused(){return false;}
  override check(now:number){
    for(const [i,s] of this.seats.entries()){
      if(now-s.last>=this.silenceMs)s.missing=true;
      if(s.missing && !this.remaining(i,now))this.removed.add(i);
    }
    if(this.removed.size===this.seats.length)this.result="cancel";
  }
  override signal(side:number,now:number){
    this.check(now);
    if(!this.removed.has(side))Object.assign(this.seats[side],{missing:false,left:budget,last:now});
  }
}
