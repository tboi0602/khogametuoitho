import {it,expect} from "vitest";
import {createHash} from "node:crypto";
import {createNeuralModel} from "./neural-model";
import {parseLabModel} from "./lab-data";
import {initialRefinement,refinementAxes,refinementModel,refinementProposals,advanceRefinement,validateRefinement,refinementFitness} from "./policy-refinement";
const options={population:8,generations:3,seed:42,seeds:[41001],validationSeeds:[42001],maxPieces:100};
it("preserves the exact legacy proposal sequence before and after later terminal probes",()=>{
 const base=createNeuralModel(42,4),hash=(x:unknown)=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
 expect(hash(refinementProposals(base,initialRefinement(),options))).toBe("dd5f9771f8b93a12f218e6a39668a161b0f2098f747bfebc62a95dc0061c5923");
 expect(hash(refinementProposals(base,{...initialRefinement(),generation:5,terminalPenalty:0},{...options,terminalProbes:true}))).toBe("00cb02bdbff420521fd43b203755aca853ed13bab736e661ab5c0a996be8f9a0");
});
it("can learn cover depth, transitions, held-I readiness and left slopes without changing the neural body or parent",()=>{
 const base=createNeuralModel(42,4),before=structuredClone(base),axes=refinementAxes("extended"),offsets=axes.map(()=>0);
 expect(axes).toHaveLength(43);expect(new Set(axes.map(a=>a.index)).size).toBe(43);
 for(const index of [20,29,68,69,140,141,148]){const axis=axes.findIndex(a=>a.index===index);expect(axis).toBeGreaterThanOrEqual(0);offsets[axis]=2;}
 const model=refinementModel(base,offsets,0,"extended");expect(model.weights).toEqual(base.weights);
 for(const index of [20,29,68,69,140,141,148])expect(model.baseWeights![index]).toBe(base.baseWeights![index]+2);
 expect(base).toEqual(before);
 const config={...options,geometryAxes:"extended" as const,coordinateMutations:true},state=initialRefinement(config),proposals=refinementProposals(base,state,config);
 expect(proposals).toEqual(refinementProposals(base,state,config));
 const next=advanceRefinement(state,proposals,proposals.map(p=>({index:p.index,fitness:p.index})));
 expect(next.geometryAxes).toBe("extended");expect(next.mean).toHaveLength(43);expect(next.deviation.every(v=>v>0)).toBe(true);
 expect(()=>refinementProposals(base,initialRefinement(),config)).toThrow(/geometry/);
 expect(()=>validateRefinement({...config,structuredProbes:true},[])).toThrow(/Extended/);
});
it("records bounded long-rollout refinement while maintaining survival ahead of quad rewards",()=>{
 const config={...options,geometryAxes:"extended" as const,maxPieces:1000,validationMaxPieces:2000};validateRefinement(config,[]);
 expect(()=>validateRefinement({...config,maxPieces:2001},[])).toThrow();expect(()=>validateRefinement({...config,validationMaxPieces:2001},[])).toThrow();
 const checkpoint={kind:"block-duel-model",version:"block-duel-placement-v1",id:"long",name:"long",model:createNeuralModel(42,4),dataSeeds:[41001,42001],trainCount:1,validationCount:1,metrics:{epoch:1,trainLoss:1,validationLoss:1,validationAccuracy:0},refinement:{schema:1,baseId:"parent",generation:1,options:config,fitness:1,personalLoss:1}};
 expect(parseLabModel(checkpoint)).toEqual(checkpoint);
 const score=(pieces:number,quads:number,openWellRate:number)=>refinementFitness([{pieces,quads,openWellRate}],2000,1,1,{survivalFirst:true,quadWeight:1000,wellWeight:1000});expect(score(2000,0,0)).toBeGreaterThan(score(1999,200,1));
});
