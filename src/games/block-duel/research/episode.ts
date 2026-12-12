import {chooseModel,planWithModel} from "./model-decision";
import type {NeuralModel} from "./neural-model";
import {act} from "../logic/engine";
import {newEpisode,placements,RESEARCH_SCHEMA,type Placement} from "./environment";
import {choose,seededRandom} from "./policy";
import type {Split} from "./config";
import {searchRightWell,type SearchOptions} from "./right-well-search";

export type Sample={schema:1;engineHash:string;teacherId:string;split:Split;seed:number;step:number;candidates:Array<{id:string;features:number[];actions:Placement["actions"]}>;chosen:number;source:"heuristic"|"random"};
export type Replay={schema:1;engineHash:string;seed:number;actions:Placement["actions"][];final:{pieces:number;lines:number;score:number;status:string}};
export function runEpisode(seed:number,maxPieces:number,weights:readonly number[]|"random",engineHash:string,split:Split,onSample?:(sample:Sample)=>void,search?:SearchOptions,useLearned=true,neural?:NeuralModel) {
  const state=newEpisode(seed),random=seededRandom(seed^0x51f15e),actions:Placement["actions"][]=[];
  let quads=0,holds=0,openWell=0,decisionMs=0;
  while(state.status==="playing"&&state.pieces<maxPieces) {
    const started=performance.now(),candidates=placements(state);
    const planned=search&&neural ? planWithModel(state,search,useLearned ? neural : undefined) : search ? searchRightWell(state,search,useLearned&&weights!=="random" ? weights : undefined) : null;
    const selected=planned ? candidates.findIndex(c=>c.id===planned.choiceId) : neural ? chooseModel(neural,state,candidates) : weights==="random" ? Math.floor(random()*candidates.length) : choose(candidates,weights);
    decisionMs+=performance.now()-started;
    if(onSample) onSample({schema:RESEARCH_SCHEMA,engineHash,teacherId:JSON.stringify(weights),split,seed,step:state.pieces,
      candidates:candidates.map(({id,features,actions})=>({id,features,actions})),chosen:selected,source:weights==="random" ? "random" : "heuristic"});
    const candidate=candidates[selected];
    for(const action of candidate.actions) act(state,action);
    if(state.lastClear?.lines===4) quads++;
    if(candidate.actions[0]==="hold") holds++;
    if(state.board.every(row=>!row[9])) openWell++;
    actions.push(candidate.actions);
  }
  const final={pieces:state.pieces,lines:state.lines,score:state.score,status:state.status};
  const replay:Replay={schema:RESEARCH_SCHEMA,engineHash,seed,actions,final};
  return {replay,metrics:{seed,...final,quads,holds,decisionMs,openWellRate:state.pieces ? openWell/state.pieces : 0,capped:state.status==="playing"}};
}
