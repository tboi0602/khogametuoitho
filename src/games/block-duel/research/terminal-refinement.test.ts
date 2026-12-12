import {it,expect} from "vitest";
import {newEpisode,placements} from "./environment";
import {createNeuralModel,neuralScores} from "./neural-model";
import {refinementModel,REFINEMENT_AXES,validateRefinement} from "./policy-refinement";
import {chooseModel} from "./model-decision";
import {parseLabModel} from "./lab-data";
it("learned terminal coefficients score every legal choice without a runtime action filter",()=>{
 let checked=false;
 for(let seed=201;seed<221&&!checked;seed++) {
  const state=newEpisode(seed);state.held="I";for(let y=6;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";
  const candidates=placements(state);if(!candidates.some(c=>c.state.status==="lost")||!candidates.some(c=>c.state.status==="playing"))continue;
  const base=createNeuralModel(42,4),model=refinementModel(base,REFINEMENT_AXES.map(()=>0),1000),scores=neuralScores(model,state,candidates);
  expect(scores).toHaveLength(candidates.length);scores.forEach((s,i)=>expect(s).toBe(candidates[i].state.status==="lost" ? -1000 : 0));expect(candidates[chooseModel(model,state,candidates)].state.status).toBe("playing");expect(base.baseWeights![125]).toBe(0);checked=true;
 }
 expect(checked).toBe(true);
});
it("keeps large research grids distinct from bounded browser CEM populations",()=>{
 const options={population:54,generations:1,seed:42,seeds:[58001],validationSeeds:[59001],maxPieces:500,survivalFirst:true},grid={wellBonuses:[0,.5,1],holePenalties:[300,600,900],quadBonuses:[0],trapPenalties:[0,24,72],riskPenalties:[0,72],terminalPenalties:[0],selected:{wellBonus:0,holePenalty:600,quadBonus:0,trapPenalty:24,riskPenalty:72,terminalPenalty:0}};
 expect(()=>validateRefinement(options,[])).toThrow();
 const model={kind:"block-duel-model",version:"block-duel-placement-v1",id:"v9",name:"v9",model:createNeuralModel(42,4),trainCount:1,validationCount:1,dataSeeds:[58001,59001],metrics:{epoch:1,trainLoss:1,validationLoss:1,validationAccuracy:0},refinement:{schema:1,method:"reward-grid",baseId:"parent",generation:1,options,fitness:1,personalLoss:1,grid}};
 expect(parseLabModel(model)).toEqual(model);
});
