import {act,step} from "../logic/engine";
import type {Action,State} from "../logic/types";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,type LabSample} from "./lab-data";

export type DemonstratedTurn={before:State;after:State;sample:LabSample|null;usedHold:boolean};
// The live engine remains authoritative. Match its locked outcome against
// executable model choices; unsupported tucks are visible, never guessed.
export class Demonstration {
  state:State;
  before:State;
  turns:DemonstratedTurn[]=[];
  private usedHold=false;
  constructor(readonly seed:number) {this.state=newEpisode(seed);this.before=structuredClone(this.state);}
  action(action:Action) {
    if(!["left","right","down","sonic","drop","cw","ccw","rotate180","hold"].includes(action)) return;
    const pieces=this.state.pieces,canHold=action==="hold"&&!this.state.heldUsed&&this.state.status==="playing";
    act(this.state,action);if(canHold) this.usedHold=true;
    this.capture(pieces);
  }
  tick(dt:number) {const pieces=this.state.pieces;step(this.state,Math.min(dt,.05));this.capture(pieces);}
  private capture(pieces:number) {
    if(this.state.pieces===pieces) return;
    const candidates=placements(this.before),signature=(s:State)=>JSON.stringify([s.board,s.held,s.queue,s.active.kind]);
    const actual=signature(this.state),chosen=candidates.findIndex(c=>(c.actions[0]==="hold")===this.usedHold&&signature(c.state)===actual);
    const sample=chosen<0 ? null : {...sampleFromChoice(this.seed,this.before,candidates,chosen),source:"played" as const};
    this.turns.push({before:this.before,after:structuredClone(this.state),sample,usedHold:this.usedHold});
    this.before=structuredClone(this.state);this.usedHold=false;
  }
  undo() {
    const last=this.turns.pop();if(!last) return;
    this.state=structuredClone(last.before);this.before=structuredClone(last.before);this.usedHold=false;
  }
}
