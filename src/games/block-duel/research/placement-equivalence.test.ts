import {expect,it} from "vitest";
import {act,ghost} from "../logic/engine";
import {cells} from "../logic/pieces";
import type {Action,State} from "../logic/types";
import {placements,newEpisode,boardFeatures,type Placement} from "./environment";
// Frozen original brute-force enumerator: compare all public decisions and
// exact engine states, including canonical failed-wall action paths.
function reference(state:State) {
 const result:Placement[]=[],seen=new Set<string>();
 for(const held of [false,true]) {if(held&&state.heldUsed)continue;for(let turns=0;turns<4;turns++)for(let shift=-9;shift<=9;shift++) {
 const next=structuredClone(state),actions:Action[]=[];if(held){actions.push("hold");act(next,"hold");if(next.status!=="playing")continue;}
 for(let i=0;i<turns;i++){actions.push("cw");act(next,"cw");}for(let i=0;i<Math.abs(shift);i++){const a=shift<0?"left":"right";actions.push(a);act(next,a);}
 const landing=ghost(next),key=(held?`hold|${landing.kind}|`:"")+cells(landing.kind,landing.rotation).map(([x,y])=>`${x+landing.x},${y+landing.y}`).sort().join(";");if(seen.has(key))continue;seen.add(key);const before=next.lines;actions.push("drop");act(next,"drop");result.push({id:key,actions,features:boardFeatures(next,next.lines-before,held),state:next});
 }}return result;
}
it("preserves every choice, action order and engine state across random stacks, hold and high collisions",()=>{
 let checked=0;
 for(const seed of [201,9011,23001,44001]) {let state=newEpisode(seed);for(let step=0;step<40&&state.status==="playing";step++) {const before=JSON.stringify(state),fast=placements(state);expect(fast).toEqual(reference(state));expect(JSON.stringify(state)).toBe(before);checked++;state=fast[(step*17+seed)%fast.length].state;}}
 expect(checked).toBeGreaterThan(50);
 const well=newEpisode(201);well.held="I";for(let y=20;y<24;y++)for(let x=0;x<9;x++)well.board[y][x]="G";expect(placements(well)).toEqual(reference(well));act(well,"hold");expect(placements(well)).toEqual(reference(well));
},15000);
