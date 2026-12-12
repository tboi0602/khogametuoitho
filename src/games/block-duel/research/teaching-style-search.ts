import type {State} from "../logic/types";
import {boardFeatures} from "./environment";
import {searchRightWell,rightWellValue,type SearchOptions} from "./right-well-search";

export type TeachingStyle={rightCellCost:number;holeCost:number;riskAware:boolean};
// Offline teacher experiment. The player never calls this evaluator. At high
// stacks, the teacher can trade its extra well preference for survival.
export function searchTeachingStyle(state:State,search:SearchOptions,style:TeachingStyle) {
 if(!Number.isFinite(style.rightCellCost)||style.rightCellCost<0||style.rightCellCost>12||!Number.isFinite(style.holeCost)||style.holeCost<0||style.holeCost>20||typeof style.riskAware!=="boolean")throw new Error("Invalid teaching style.");
 return searchRightWell(state,search,undefined,undefined,s=>{
  const base=rightWellValue(s);if(s.status==="lost")return base;
  const f=boardFeatures(s,0),wellPreference=style.riskAware ? Math.max(0,Math.min(1,(18-f[3]*24)/6)) : 1;
  return base-style.rightCellCost*f[6]*24*wellPreference-style.holeCost*f[1]*240;
 });
}
