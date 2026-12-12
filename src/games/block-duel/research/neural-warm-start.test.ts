import {expect,it} from "vitest";
import {createNeuralModel} from "./neural-model";
import {trainNeuralEpochs,type PreparedNeuralSample} from "./neural-training";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice} from "./lab-data";
import {parseLabModel} from "./lab-data";
import {trainLabModels} from "./lab-training";

function fixture():PreparedNeuralSample {
 const state=newEpisode(201),sample=sampleFromChoice(201,state,placements(state),0);
 return {sample,chosen:0,inputs:[{indices:[0],values:[1]},{indices:[1],values:[1]}]};
}
it("continues exact parent tensors without modifying the parent or sharing epoch arrays",()=>{
 const parent=createNeuralModel(7,4,Array(149).fill(.2),16);
 parent.weights[parent.weights.length-1]=.3;
 const before=structuredClone(parent),data=[fixture()],options={epochs:2,learningRate:0,seed:42,neuralVersion:4 as const,residualLimit:16 as const};
 const generator=trainNeuralEpochs(data,data,options,undefined,parent),first=generator.next().value!;
 if(!("model" in first))throw new Error("Missing epoch");
 expect(first.model).toEqual(parent);
 first.model.weights[0]=77;first.model.baseWeights![0]=88;
 const second=generator.next().value!;
 if(!("model" in second))throw new Error("Missing epoch");
 expect(second.model).toEqual(before);expect(parent).toEqual(before);
});
it("records the parent and its seed history while keeping a fresh linear baseline",()=>{
 const samples=[201,205].map(seed=>{const state=newEpisode(seed);return sampleFromChoice(seed,state,placements(state),0);});
 const options={kind:"neural" as const,neuralVersion:4 as const,epochs:1,learningRate:.0001,seed:42,recoveryCount:0,residualLimit:16 as const};
 const parent=[...trainLabModels("warm-parent",samples,options)].at(-1)!;
 parent.dataSeeds.push(81234);const original=JSON.stringify([parent,samples]);
 const result=[...trainLabModels("warm-child",samples,{...options,warmStartId:parent.id},undefined,undefined,parent)];
 expect(result[0].training?.warmStartId).toBeUndefined();expect(result[0].dataSeeds).not.toContain(81234);
 expect(result[1].training?.warmStartId).toBe(parent.id);expect(result[1].dataSeeds).toContain(81234);
 expect(parseLabModel(result[1])).toEqual(result[1]);expect(JSON.stringify([parent,samples])).toBe(original);
 expect(()=>[...trainLabModels("bad",samples,options,undefined,undefined,parent)]).toThrow(/exact neural parent/);
 expect(()=>[...trainLabModels("bad",samples,{...options,warmStartId:parent.id})]).toThrow(/exact neural parent/);
},10000);
it("updates warm tensors deterministically and rejects incompatible encoding or base replacement",()=>{
 const parent=createNeuralModel(7,4,Array(149).fill(0),16),data=[fixture()],options={epochs:1,learningRate:.0001,seed:42,neuralVersion:4 as const,residualLimit:16 as const};
 const a=[...trainNeuralEpochs(data,data,options,undefined,parent)];
 expect(a).toEqual([...trainNeuralEpochs(data,data,options,undefined,parent)]);
 expect(a[0].model.weights).not.toEqual(parent.weights);expect(a[0].model.baseWeights).toEqual(parent.baseWeights);
 expect(()=>[...trainNeuralEpochs(data,data,{...options,residualLimit:4},undefined,parent)]).toThrow(/same encoding/);
 expect(()=>[...trainNeuralEpochs(data,data,{...options,neuralVersion:5},undefined,parent)]).toThrow(/same encoding/);
 expect(()=>[...trainNeuralEpochs(data,data,options,Array(149).fill(1),parent)]).toThrow(/replace/);
});
