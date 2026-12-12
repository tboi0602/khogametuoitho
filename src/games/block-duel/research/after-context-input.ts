import {KINDS} from "../logic/pieces";
import {wellInput,WELL_INPUTS} from "./well-input";
import {publicAfterContext} from "./public-after-context";
import type {PlacementObservation,SparseInput} from "./placement-observation";

export const AFTER_GEOMETRY=[...Array.from({length:10},(_,i)=>i),64,66,124,126,127,130,133,134,135,136,...Array.from({length:8},(_,i)=>141+i)] as const;
export const AFTER_GROUPS=7+8+4*7;
export const AFTER_INPUTS=WELL_INPUTS+AFTER_GROUPS*AFTER_GEOMETRY.length;
// Geometry crossed with the actual public context after each hold/place
// decision. Every next-piece kind is represented, rather than only next I.
export function afterContextInput(observation:PlacementObservation,board:readonly (readonly unknown[])[],features:readonly number[]):SparseInput {
 const input=wellInput(observation,board,features),geometry=new Map(input.indices.map((k,i)=>[k,input.values[i]])),after=publicAfterContext(observation,features[9]===1);
 const contexts=[...KINDS.map(k=>k===after.active),...[...KINDS,null].map(k=>k===after.held),...Array.from({length:4},(_,i)=>KINDS.map(k=>k===after.next[i])).flat()];
 contexts.forEach((present,c)=>{if(present)AFTER_GEOMETRY.forEach((k,g)=>{const value=geometry.get(k)??0;if(value){input.indices.push(WELL_INPUTS+c*AFTER_GEOMETRY.length+g);input.values.push(value);}});});
 return input;
}
