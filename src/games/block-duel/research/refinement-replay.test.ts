import {it,expect} from "vitest";
import {validateRefinement,refinementTrainingSeeds} from "./policy-refinement";
import {parseLabModel} from "./lab-data";
import {createNeuralModel} from "./neural-model";
const options={population:4,generations:4,seed:42,seeds:Array.from({length:12},(_,i)=>i+1),validationSeeds:[20,21],maxPieces:1000,seedBatchSize:4,replaySeeds:[1,2,3,4],replayPerBatch:2};
it("rehearses difficult training seeds while rotating all other seeds, never sampling selection seeds",()=>{
 const before=structuredClone(options);validateRefinement(options,[]);
 const batches=Array.from({length:4},(_,i)=>refinementTrainingSeeds(options,i));
 expect(batches).toEqual([[1,2,5,6],[3,4,7,8],[1,2,9,10],[3,4,11,12]]);
 expect(new Set(batches.flat()).size).toBe(12);batches.forEach(batch=>expect(new Set(batch).size).toBe(4));expect(options).toEqual(before);
 const legacy={...options,replaySeeds:undefined,replayPerBatch:undefined};
 expect(refinementTrainingSeeds(legacy,0)).toEqual([1,2,3,4]);expect(refinementTrainingSeeds(legacy,1)).toEqual([5,6,7,8]);
});
it("rejects unrecorded, duplicate or impossible replay budgets and persists the training provenance",()=>{
 for(const bad of [{replaySeeds:[99]},{replaySeeds:[1,1]},{replaySeeds:[]},{replayPerBatch:0},{replayPerBatch:1.5},{replayPerBatch:5},{seedBatchSize:12}])expect(()=>validateRefinement({...options,...bad},[])).toThrow(/replay/);
 expect(()=>validateRefinement({...options,replaySeeds:undefined},[])).toThrow(/replay/);
 expect(()=>validateRefinement({...options,replayPerBatch:undefined},[])).toThrow(/replay/);
 const checkpoint={kind:"block-duel-model",version:"block-duel-placement-v1",id:"replay",name:"replay",model:createNeuralModel(42,4),dataSeeds:[...options.seeds,...options.validationSeeds],trainCount:1,validationCount:1,metrics:{epoch:1,trainLoss:1,validationLoss:1,validationAccuracy:0},refinement:{schema:1,baseId:"parent",generation:1,options,fitness:1,personalLoss:1}};
 expect(parseLabModel(checkpoint)).toEqual(checkpoint);
});
