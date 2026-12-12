import {it,expect} from "vitest";
import {createNeuralModel,neuralForward,parseNeuralModel,inputCount,NEURAL_HIDDEN} from "./neural-model";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,parseLabModel} from "./lab-data";
import {prepareNeuralData,trainNeuralEpochs,evaluateNeural} from "./neural-training";
import {trainLabModels} from "./lab-training";

it("keeps old bounds unchanged and serializes the larger v4 correction explicitly",()=>{
 const input={indices:[130],values:[1]},legacy=createNeuralModel(42,4),larger=createNeuralModel(42,4,undefined,16);
 for(const model of [legacy,larger]) {model.baseWeights![130]=7;model.weights.fill(10);}
 expect(neuralForward(legacy,input).value).toBe(8);expect(neuralForward(larger,input).value).toBe(23);
 expect(parseNeuralModel(JSON.parse(JSON.stringify(larger)))).toEqual(larger);
 expect(parseNeuralModel(legacy).residualLimit).toBe(1);
 expect(()=>parseNeuralModel({...larger,residualLimit:2})).toThrow();
 expect(()=>parseNeuralModel({...createNeuralModel(42,3),residualLimit:16})).toThrow();
 expect(()=>createNeuralModel(42,3,undefined,16)).toThrow();
});

it("matches the nonlinear correction derivative to a numerical finite difference",()=>{
 const model=createNeuralModel(42,4,undefined,16),input={indices:[0,130],values:[.1,1]},output=inputCount(model)*NEURAL_HIDDEN+NEURAL_HIDDEN;
 model.weights[output]=.2;const forward=neuralForward(model,input),epsilon=1e-6;
 const plus=structuredClone(model),minus=structuredClone(model);plus.weights[output]+=epsilon;minus.weights[output]-=epsilon;
 const numerical=(neuralForward(plus,input).value-neuralForward(minus,input).value)/(2*epsilon);
 expect(numerical).toBeCloseTo(forward.derivative*forward.hidden[0],6);
});

it("learns with the larger correction and keeps labels and model metadata intact",()=>{
 const sample=(seed:number)=>{const state=newEpisode(seed),choices=placements(state);return sampleFromChoice(seed,state,choices,choices.findIndex(c=>c.actions[0]==="hold"));};
 const samples=[sample(201),sample(202),sample(205)],before=JSON.stringify(samples),prepared=prepareNeuralData(samples,4).prepared,train=prepared.slice(0,2),val=prepared.slice(2);
 const options={epochs:8,learningRate:.003,seed:42,neuralVersion:4 as const,residualLimit:16 as const};
 const rows=[...trainNeuralEpochs(train,val,options)];expect(rows.at(-1)!.row.trainLoss).toBeLessThan(evaluateNeural(train,createNeuralModel(42,4,undefined,16)).loss);
 expect(rows).toEqual([...trainNeuralEpochs(train,val,options)]);
 const models=[...trainLabModels("capacity",samples,{...options,kind:"neural",epochs:1,recoveryCount:0})],checkpoint=models.at(-1)!;
 expect(checkpoint.model.kind==="neural-placement"&&checkpoint.model.residualLimit).toBe(16);
 expect(parseLabModel(JSON.parse(JSON.stringify(checkpoint)))).toEqual(checkpoint);
 expect(()=>parseLabModel({...checkpoint,training:{...checkpoint.training,residualLimit:4}})).toThrow();
 expect(JSON.stringify(samples)).toBe(before);
});
