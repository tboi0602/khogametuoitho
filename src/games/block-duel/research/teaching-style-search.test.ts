import {it,expect} from "vitest";
import {newEpisode} from "./environment";
import {searchRightWell} from "./right-well-search";
import {searchTeachingStyle} from "./teaching-style-search";

it("retains the original search when teacher costs are disabled and masks all hidden future information",()=>{
 const state=newEpisode(201);state.held="I";
 for(let y=20;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";
 expect(searchTeachingStyle(state,{depth:3,width:8},{rightCellCost:0,holeCost:0,riskAware:false})).toEqual(searchRightWell(state,{depth:3,width:8}));
 const before=JSON.stringify(state),other=structuredClone(state);other.rng=987;other.queue=[...state.queue.slice(0,5),"I","I","I","I"];
 const style={rightCellCost:4,holeCost:5,riskAware:true};
 expect(searchTeachingStyle(state,{depth:4,width:8},style)).toEqual(searchTeachingStyle(other,{depth:4,width:8},style));expect(JSON.stringify(state)).toBe(before);
 expect(()=>searchTeachingStyle(state,{depth:3,width:8},{...style,holeCost:-1})).toThrow();
});
