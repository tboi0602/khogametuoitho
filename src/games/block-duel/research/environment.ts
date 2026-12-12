import {act,createState,ghost,fits} from "../logic/engine";
import {cells} from "../logic/pieces";
import type {Action,State} from "../logic/types";
import {copyPlacementState} from "./placement-state";

export const RESEARCH_SCHEMA=1;
export const FEATURE_NAMES=["height","holes","bumpiness","maxHeight","cleared","lost","rightWellFill","quad","heldI","usedHold"] as const;
export type Features=number[];
export type Placement={id:string;actions:Action[];features:Features;state:State};

export function newEpisode(seed:number) {
  const state=createState({mode:"practice",seed});act(state,"start");return state;
}
// Fixed, documented normalization; no statistics are fitted on test boards.
export function boardFeatures(state:State,cleared:number,usedHold=false):Features {
  const heights=Array.from({length:10},()=>0);let holes=0;
  for(let x=0;x<10;x++) {
    let seen=false;
    for(let y=0;y<24;y++) {
      if(state.board[y][x]) {if(!seen) heights[x]=24-y;seen=true;}
      else if(seen) holes++;
    }
  }
  return [heights.reduce((a,b)=>a+b,0)/240,holes/240,
    heights.slice(1).reduce((sum,h,i)=>sum+Math.abs(h-heights[i]),0)/216,
    Math.max(...heights)/24,cleared/4,state.status==="lost" ? 1 : 0,
    state.board.filter(row=>Boolean(row[9])).length/24,cleared===4 ? 1 : 0,state.held==="I" ? 1 : 0,usedHold ? 1 : 0];
}
// Enumerate both playing now and holding first, then rotate/shift/drop.
// Hold has its own decision identity even when landing cells coincide.
export function placements(state:State):Placement[] {
  if(state.status!=="playing"||state.settings.mode!=="practice") return [];
  const result:Placement[]=[],seen=new Set<string>();
  for(const held of [false,true]) {
    if(held&&state.heldUsed) continue;
    for(let turns=0;turns<4;turns++) {
      const rotated=copyPlacementState(state),prefix:Action[]=[];
      if(held) {prefix.push("hold");act(rotated,"hold");if(rotated.status!=="playing") continue;}
      for(let i=0;i<turns;i++) {prefix.push("cw");act(rotated,"cw");}
      const horizontal=new Set<number>();
      for(let shift=-9;shift<=9;shift++) {
        // Failed wall moves do not change engine state. Deduplicate their
        // endpoints before cloning, preserving the original first action path.
        let x=rotated.active.x;
        for(let i=0;i<Math.abs(shift);i++) {const trial=x+(shift<0 ? -1 : 1);if(fits(rotated,{...rotated.active,x:trial})) x=trial;}
        if(horizontal.has(x)) continue;horizontal.add(x);
        const next=copyPlacementState(rotated),actions=[...prefix];
        for(let i=0;i<Math.abs(shift);i++) {const action=shift<0 ? "left" : "right";actions.push(action);act(next,action);}
        const landing=ghost(next),key=(held ? `hold|${landing.kind}|` : "")+cells(landing.kind,landing.rotation).map(([x,y])=>`${x+landing.x},${y+landing.y}`).sort().join(";");
        if(seen.has(key)) continue;seen.add(key);
        const before=next.lines;actions.push("drop");act(next,"drop");
        result.push({id:key,actions,features:boardFeatures(next,next.lines-before,held),state:next});
      }
    }
  }
  return result;
}
export function validPlacementActions(actions:readonly Action[]) {
  return actions.length>=1&&actions.length<=33&&actions.at(-1)==="drop"&&actions.slice(0,-1).every((a,i)=>["cw","left","right"].includes(a)||(a==="hold"&&i===0));
}
export function executePlacement(state:State,actions:readonly Action[]) {
  if(state.settings.mode!=="practice") throw new Error("Research environment is solo practice only");
  if(!validPlacementActions(actions)) throw new Error("Invalid research placement actions");
  for(const action of actions) act(state,action);
}
export function asciiBoard(state:State) {
  const board:string[][]=state.board.map(row=>row.map(cell=>cell ? "[]" : "  "));
  const landing=ghost(state);
  if(state.status==="playing") for(const [x,y] of cells(landing.kind,landing.rotation)) {
    const px=x+landing.x,py=y+landing.y;if(board[py]?.[px]==="  ") board[py][px]="..";
  }
  return board.slice(4).map(row=>`|${row.join("")}|`).join("\n")+"\n+--------------------+";
}
