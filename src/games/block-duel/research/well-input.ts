import {topologyInput,TOPOLOGY_INPUTS} from "./topology-input";
import type {PlacementObservation,SparseInput} from "./placement-observation";
export const WELL_FEATURES=["openWell","fourReady","twoReady","deepLeftWells","highStackRisk","leftHoles","leftMax","eightReady","sevenReady","oddLeftColumns","heldIReady",...Array.from({length:8},(_,i)=>`leftSlope${i}`)] as const;
export const WELL_INPUTS=TOPOLOGY_INPUTS+WELL_FEATURES.length;
// Additional observable geometry, not decisions or fixed playing weights.
export function wellInput(observation:PlacementObservation,board:readonly (readonly unknown[])[],features:readonly number[]):SparseInput {
 const input=topologyInput(observation,board,features),height=Array<number>(10).fill(0);let holes=0,ready=0,eight=0,seven=0;
 for(let x=0;x<10;x++) for(let y=0;y<24;y++) {if(board[y][x]) {if(!height[x]) height[x]=24-y;} else if(height[x]&&x<9) holes++;}
 for(const row of board) if(!row[9]) {const count=row.slice(0,9).filter(Boolean).length;if(count===9) ready++;if(count===8) eight++;if(count===7) seven++;}
 const left=height.slice(0,9),traps=left.reduce((n,h,i)=>n+Math.max(0,Math.min(left[i-1]??24,left[i+1]??24)-h-2),0);
 const extras=[board.every(row=>!row[9]) ? 1 : 0,ready>=4 ? 1 : 0,ready>=2 ? 1 : 0,traps/24,Math.max(0,Math.max(...height)-12)**2/144,holes/216,Math.max(...left)/24,eight/24,seven/24,left.filter(h=>h%2).length/9,features[8]*ready/24,...left.slice(1).map((h,i)=>Math.abs(h-left[i])/24)];
 extras.forEach((value,i)=>{if(value) {input.indices.push(TOPOLOGY_INPUTS+i);input.values.push(value);}});
 return input;
}
