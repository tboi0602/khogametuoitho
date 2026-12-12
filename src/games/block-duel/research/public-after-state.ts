import {HIDDEN,type State} from "../logic/types";
import {fits} from "../logic/engine";
import {newEpisode} from "./environment";
import {candidateBoard,type PlacementObservation} from "./placement-observation";
import type {LabSample} from "./lab-data";
import {publicAfterContext} from "./public-after-context";
export {publicAfterContext} from "./public-after-context";

// Rebuild only information known before the recorded placement. Padding is
// masked and cannot be played by the teacher's two/three-piece continuation.
export function publicAfterState(observation:PlacementObservation,candidate:LabSample["candidates"][number]):State {
 candidateBoard(observation,candidate.id); // Validate cells, hold identity and line removal.
 const usedHold=candidate.actions[0]==="hold";
 if(candidate.id.startsWith("hold|")!==usedHold||candidate.features.length!==10) throw new Error("Inconsistent recorded hold or feature context.");
 const context=publicAfterContext(observation,usedHold),kind=usedHold ? observation.held??observation.next[0] : observation.current;
 const board=Array.from({length:24},(_,y)=>Array.from({length:10},(_,x)=>observation.board[y*10+x]==="." ? null : observation.board[y*10+x] as State["board"][number][number]));
 for(const point of candidate.id.split("|").at(-1)!.split(";")){const [x,y]=point.split(",").map(Number);board[y][x]=kind;}
 const remaining=board.filter(row=>!row.every(Boolean)),state=newEpisode(1);
 state.board=[...Array.from({length:24-remaining.length},()=>Array<State["board"][number][number]>(10).fill(null)),...remaining];
 state.active={kind:context.active,x:3,y:HIDDEN,rotation:0};state.lowest=HIDDEN;
 state.held=context.held;state.heldUsed=false;state.queue=[...context.next,...Array(16-context.next.length).fill("O")];state.rng=1;
 state.status=candidate.features[5]===1 ? "lost" : "playing";
 if(state.status==="playing"&&!fits(state,state.active)) throw new Error("Recorded placement has an inconsistent spawn state.");
 return state;
}
