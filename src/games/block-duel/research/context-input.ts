import {KINDS} from "../logic/pieces";
import {wellInput,WELL_INPUTS} from "./well-input";
import type {PlacementObservation,SparseInput} from "./placement-observation";

// Geometry crossed with public context lets the learned linear ranker value
// readiness differently when I is held/nearby, without a hand-written policy.
export const CONTEXT_GEOMETRY=[64,66,124,126,127,130,133,134,135,136] as const;
export const CONTEXT_GROUPS=20;
export const CONTEXT_INPUTS=WELL_INPUTS+CONTEXT_GROUPS*CONTEXT_GEOMETRY.length;
export function contextInput(observation:PlacementObservation,board:readonly (readonly unknown[])[],features:readonly number[]):SparseInput {
 const input=wellInput(observation,board,features),geometry=new Map(input.indices.map((k,i)=>[k,input.values[i]]));
 const contexts=[...KINDS.map(k=>k===observation.current),...[...KINDS,null].map(k=>k===observation.held),...observation.next.map(k=>k==="I")];
 contexts.forEach((present,c)=>{if(present)CONTEXT_GEOMETRY.forEach((k,g)=>{const value=geometry.get(k)??0;if(value){input.indices.push(WELL_INPUTS+c*CONTEXT_GEOMETRY.length+g);input.values.push(value);}});});
 return input;
}
