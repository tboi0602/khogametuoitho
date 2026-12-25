import { isTurnGame } from "../../games/connections";

export const budget = 20000;
export const silence = 2200;
// Turn-based games stay playable on a very slow link, so only treat a seat as
// lost after a silence that a 5 second round trip cannot cause by itself.
export function silenceTimeout(game:string) {
  return isTurnGame(game) ? 8000 : undefined;
}
export type Outcome = "cancel" | 0 | 1;

// A number denotes the forfeiting seat. Times come exclusively from the room.
export class DisconnectBudget {
  constructor(readonly silenceMs = silence) {}
  readonly seats = [0,1].map(()=>({last:0, left:budget, missing:false}));
  result: Outcome | undefined;

  remaining(side:number, now:number) {
    const s=this.seats[side];
    return Math.max(0,s.left-(s.missing ? now-s.last : 0));
  }

  check(now:number) {
    if (this.result!==undefined) return;
    for (const s of this.seats) if (now-s.last>=this.silenceMs) s.missing=true;
    const lost=this.seats.findIndex((s,i)=>s.missing && !this.remaining(i,now));
    if (lost<0) return;
    const other=this.seats[1-lost];
    this.result=other.missing || now-other.last>1200 ? "cancel" : lost===0 ? 0 : 1;
  }

  signal(side:number, now:number) {
    this.check(now);
    if (this.result!==undefined) return;
    const s=this.seats[side];
    s.left=this.remaining(side,now);
    s.last=now;
    s.missing=false;
  }

  get paused() { return this.seats.some(s=>s.missing); }
}

export class Replay {
  seq=0;
  private history:string[]=[];
  add(packet:unknown[]) {
    const data=JSON.stringify(["event",++this.seq,packet]);
    this.history.push(data);
    if(this.history.length>96) this.history.shift();
    return data;
  }
  after(seq:number) {
    if(!Number.isSafeInteger(seq)||seq>this.seq||seq<this.seq-this.history.length) return null;
    return this.history.slice(this.history.length-(this.seq-seq));
  }
}
