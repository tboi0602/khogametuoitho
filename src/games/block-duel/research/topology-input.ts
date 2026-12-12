import type {PlacementObservation,SparseInput} from "./placement-observation";
import {KINDS} from "../logic/pieces";
export const TOPOLOGY_INPUTS=130;
// Low-dimensional geometry discourages memorizing individual board images.
export function topologyInput(observation:PlacementObservation,board:readonly (readonly unknown[])[],features:readonly number[]):SparseInput {
  const heights=Array<number>(10).fill(0),holes=Array<number>(10).fill(0),cover=Array<number>(10).fill(0);
  for(let x=0;x<10;x++) for(let y=0;y<24;y++) {
    if(board[y][x]) {if(heights[x]===0) heights[x]=24-y;}
    else if(heights[x]) {holes[x]++;cover[x]+=heights[x]-(24-y);}
  }
  const wells=heights.map((h,x)=>Math.max(0,Math.min(heights[x-1]??24,heights[x+1]??24)-h));
  const rows=board.map(row=>row.filter(Boolean).length/10),left=heights.slice(0,9);
  let rt=0,ct=0;for(let y=0;y<24;y++) for(let x=0;x<10;x++) {
    if(x===0 ? !board[y][x] : !!board[y][x]!==!!board[y][x-1]) rt++;
    if(y===0 ? !board[y][x] : !!board[y][x]!==!!board[y-1][x]) ct++;
  }
  const dense=[...heights.map(h=>h/24),...holes.map(h=>h/24),...cover.map(h=>h/576),...wells.map(h=>h/24),...rows,
    left.slice(1).reduce((n,h,x)=>n+Math.abs(h-left[x]),0)/192,Math.min(...left)/24,
    board.filter(row=>!row[9]&&row.slice(0,9).every(Boolean)).length/24,heights[9]/24,rt/264,ct/250,
    ...KINDS.map(k=>k===observation.current ? 1 : 0),...[...KINDS,null].map(k=>k===observation.held ? 1 : 0),
    ...observation.next.flatMap(kind=>KINDS.map(k=>k===kind ? 1 : 0)),...features];
  if(dense.length!==TOPOLOGY_INPUTS) throw new Error("Invalid topology vector.");
  const indices:number[]=[],values:number[]=[];dense.forEach((value,i)=>{if(value) {indices.push(i);values.push(value);}});
  return {indices,values};
}
