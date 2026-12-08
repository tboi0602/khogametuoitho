import {ghost,HIDDEN} from "../../logic/engine";
import {cells} from "../../logic/pieces";
import type {State} from "../../logic/types";

export type Cue="move"|"rotate"|"hold"|"lock"|"clear"|"spin"|"quad"|"perfect"|"garbage"|"win"|"lose"|"start"|"countdown";
export type FeedbackEvent={kind:Cue;power:number;points:Array<[number,number]>};
export function feedbackSnapshot(state:State,epoch:string,received=0,pending=0,countdown=0) {
  const landing=ghost(state);
  return {epoch,elapsed:state.elapsed,pieces:state.pieces,clear:state.lastClear?.id??0,
    status:state.status,x:state.active.x,rotation:state.active.rotation,held:state.heldUsed,
    received,pending,countdown,
    points:cells(landing.kind,landing.rotation).map(([x,y]):[number,number]=>[(x+landing.x+.5)*30,(y+landing.y-HIDDEN+.5)*30])};
}
export type FeedbackSnapshot=ReturnType<typeof feedbackSnapshot>;
export function detectFeedback(previous:FeedbackSnapshot|null,next:FeedbackSnapshot,state:State):FeedbackEvent[] {
  if(!previous||previous.epoch!==next.epoch||next.elapsed<previous.elapsed) return [];
  const events:FeedbackEvent[]=[];
  const add=(kind:Cue,power=1,points=previous.points)=>events.push({kind,power,points});
  if(next.countdown>0&&next.countdown!==previous.countdown) add("countdown",next.countdown);
  if(previous.status!==next.status) {
    if(next.status==="playing"&&previous.status==="ready") add("start");
    if(next.status==="won") add("win");
    if(next.status==="lost") add("lose");
  }
  if(next.received>previous.received||next.pending>previous.pending) add("garbage",Math.max(next.received-previous.received,next.pending-previous.pending));
  if(next.pieces>previous.pieces) {
    const clear=state.lastClear;
    if(clear&&clear.id!==previous.clear&&clear.lines>0) add(clear.perfect ? "perfect" : clear.spin ? "spin" : clear.lines===4 ? "quad" : "clear",clear.lines+Math.min(4,Math.max(0,clear.combo)));
    else add("lock");
  } else if(next.status==="playing") {
    if(next.held&&!previous.held) add("hold");
    else if(next.rotation!==previous.rotation) add("rotate");
    else if(next.x!==previous.x) add("move");
  }
  return events;
}
