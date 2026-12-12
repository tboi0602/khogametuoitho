import {it,expect} from "vitest";
import {createNeuralModel} from "./neural-model";
import {initialRefinement,refinementAxes,refinementModel,refinementAnchorState,refinementProposals} from "./policy-refinement";
import {parseLabModel,sampleFromChoice} from "./lab-data";
import {trainLabModels} from "./lab-training";
import {refineLabModels} from "./refinement-run";
import {newEpisode,placements} from "./environment";
const options={population:8,generations:4,seed:42,seeds:[41001,41002],validationSeeds:[42001,42002],maxPieces:10,geometryAxes:"extended" as const,coordinateMutations:true,validationAnchor:true};
it("retains the exact selection winner and mutates around it without losing the fitted mean",()=>{
 const base=createNeuralModel(42,4,undefined,16),axes=refinementAxes("extended"),offsets=axes.map(()=>0);
 offsets[axes.findIndex(a=>a.index===130)]=2;offsets[axes.findIndex(a=>a.index===140)]=.3;
 const winner=refinementModel(base,offsets,100,"extended"),state={...initialRefinement(options),generation:3,mean:axes.map(()=>.25),champion:axes.map(()=>9)},before=structuredClone({base,winner,state});
 const anchored=refinementAnchorState(state,base,winner,options);expect(anchored.champion).toEqual(offsets);expect(anchored.mean).toEqual(state.mean);expect(anchored.terminalPenalty).toBe(100);
 const proposals=refinementProposals(base,state,options,winner);expect(proposals[0].model).toEqual(winner);expect(proposals[0].model).not.toBe(winner);
 expect(proposals[2].offsets[0]).toBe(offsets[0]);expect({base,winner,state}).toEqual(before);
 anchored.mean[0]=99;expect(state.mean[0]).toBe(.25);
 expect(refinementAnchorState(state,base,winner,{...options,validationAnchor:false})).toBe(state);
});
it("rejects incompatible winners and records the explicit strategy on import",()=>{
 const base=createNeuralModel(42,4),state=initialRefinement(options),body=structuredClone(base);body.weights[0]+=.01;
 expect(()=>refinementProposals(base,state,options)).toThrow(/selected model/);
 expect(()=>refinementProposals(base,state,options,body)).toThrow(/neural body/);
 const outside=structuredClone(base);outside.baseWeights![0]+=1;expect(()=>refinementProposals(base,state,options,outside)).toThrow(/outside/);
 const checkpoint={kind:"block-duel-model",version:"block-duel-placement-v1",id:"anchor",name:"anchor",model:base,dataSeeds:[...options.seeds,...options.validationSeeds],trainCount:1,validationCount:1,metrics:{epoch:1,trainLoss:1,validationLoss:1,validationAccuracy:0},refinement:{schema:1,baseId:"parent",generation:1,options,fitness:1,personalLoss:1}};
 expect(parseLabModel(checkpoint)).toEqual(checkpoint);expect(()=>parseLabModel({...checkpoint,refinement:{...checkpoint.refinement,options:{...options,validationAnchor:"yes"}}})).toThrow(/anchor/);
});
it("runs the browser-compatible training pipeline with anchoring and leaves samples and parent untouched",()=>{
 const samples=[201,205].map(seed=>{const state=newEpisode(seed);return sampleFromChoice(seed,state,placements(state),0);});
 const base=[...trainLabModels("anchor-parent",samples,{kind:"neural",neuralVersion:4,recoveryCount:0,epochs:1,learningRate:.001,seed:42})].at(-1)!,before=JSON.stringify({base,samples});
 const result=[...refineLabModels("anchor-child",base,samples,{...options,population:4,generations:2},[])];
 expect(result.length).toBeGreaterThanOrEqual(1);expect(result.every(m=>m.refinement?.options.validationAnchor===true)).toBe(true);expect(JSON.stringify({base,samples})).toBe(before);
},10000);
