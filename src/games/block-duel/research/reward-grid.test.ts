import {it,expect} from "vitest";
import {createNeuralModel} from "./neural-model";
import {structuredRefinementOffsets,refinementModel,initialRefinement,refinementProposals} from "./policy-refinement";
import {parseLabModel} from "./lab-data";
it("reproduces all reward-grid candidates and exposes the same probes to browser self-play without policy guards",()=>{
 const base=createNeuralModel(42,4),before=JSON.stringify(base),grid=structuredRefinementOffsets();expect(grid).toHaveLength(24);
 const selected=grid.find(p=>p.wellBonus===0&&p.holePenalty===600&&p.quadBonus===0)!,model=refinementModel(base,selected.offsets);expect(model.baseWeights![135]).toBe(-600);expect(model.baseWeights![130]).toBe(0);expect(model.weights).toEqual(base.weights);expect(JSON.stringify(base)).toBe(before);
 const options={population:8,generations:1,seed:42,seeds:[41001],validationSeeds:[42001],maxPieces:10,structuredProbes:true},proposals=refinementProposals(base,initialRefinement(),options);
 expect(proposals[0].model).toEqual(base);expect(proposals[1].offsets).toEqual(grid[0].offsets);expect(proposals[5].offsets).toEqual(selected.offsets);
});
it("imports reward-grid provenance with the separate long validation budget and rejects an undocumented choice",()=>{
 const options={population:24,generations:1,seed:42,seeds:[41001],validationSeeds:[42001],maxPieces:200,validationMaxPieces:500},grid={wellBonuses:[0,4,8,12],holePenalties:[100,300,600],quadBonuses:[0,4],selected:{wellBonus:0,holePenalty:600,quadBonus:0}},model={kind:"block-duel-model",version:"block-duel-placement-v1",id:"v8",name:"v8",model:createNeuralModel(42,4),trainCount:1,validationCount:1,dataSeeds:[41001,42001],metrics:{epoch:1,trainLoss:1,validationLoss:1,validationAccuracy:0},refinement:{schema:1,method:"reward-grid",baseId:"parent",generation:1,options,fitness:1,personalLoss:1,grid}};
 expect(parseLabModel(model)).toEqual(model);expect(()=>parseLabModel({...model,refinement:{...model.refinement,grid:{...grid,selected:{...grid.selected,holePenalty:999}}}})).toThrow(/grid/);
});

it("supports independent trap/risk probes and a survival-first objective without mutating the neural backbone",()=>{
 const base=createNeuralModel(42,4),grid=structuredRefinementOffsets({wellBonuses:[.5],holePenalties:[600],quadBonuses:[0],trapPenalties:[24],riskPenalties:[72]}),model=refinementModel(base,grid[0].offsets);
 expect(model.baseWeights![133]).toBe(-24);expect(model.baseWeights![134]).toBe(-72);expect(model.baseWeights![135]).toBe(-600);expect(model.weights).toEqual(base.weights);
});

it("tunes foundation readiness without changing learned safety geometry and preserves its provenance",()=>{
 const base=createNeuralModel(42,4),grid={wellBonuses:[0,1],holePenalties:[0],quadBonuses:[0,4],readyBonuses:[0,72]},probe=structuredRefinementOffsets(grid).find(p=>p.wellBonus===1&&p.quadBonus===4&&p.readyBonus===72)!,model=refinementModel(base,probe.offsets);
 expect(model.weights).toEqual(base.weights);expect(model.baseWeights![66]).toBe(72);expect(model.baseWeights![127]).toBe(4);expect(model.baseWeights![130]).toBe(1);
 model.baseWeights!.forEach((value,i)=>{if(![66,127,130].includes(i))expect(value).toBe(base.baseWeights![i]);});
 const options={population:8,generations:1,seed:42,seeds:[100001],validationSeeds:Array.from({length:40},(_,i)=>110001+i),maxPieces:500},checkpoint={kind:"block-duel-model",version:"block-duel-placement-v1",id:"style-grid",name:"test",model,dataSeeds:[...options.seeds,...options.validationSeeds],trainCount:1,validationCount:1,metrics:{epoch:1,trainLoss:1,validationLoss:1,validationAccuracy:0},refinement:{schema:1,method:"reward-grid",baseId:"parent",generation:1,options,fitness:1,personalLoss:1,grid:{...grid,selected:{wellBonus:1,holePenalty:0,quadBonus:4,readyBonus:72}}}};
 expect(parseLabModel(checkpoint)).toEqual(checkpoint);expect(()=>parseLabModel({...checkpoint,refinement:{...checkpoint.refinement,grid:{...checkpoint.refinement.grid,selected:{...checkpoint.refinement.grid.selected,readyBonus:999}}}})).toThrow(/grid/);
});
