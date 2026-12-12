import {expect,it,vi} from "vitest";
import {fitTopologyRanker} from "./topology-training";
import {createNeuralModel,parseNeuralModel,neuralScores} from "./neural-model";
import {prepareNeuralData,evaluateNeural} from "./neural-training";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,parseLabModel} from "./lab-data";
import {trainLabModels} from "./lab-training";
import {runEpisode} from "./episode";
import {DEFAULT_WEIGHTS} from "./policy";
import * as search from "./right-well-search";
function sample(seed:number) {const state=newEpisode(seed),candidates=placements(state);return sampleFromChoice(seed,state,candidates,0);}
it("fits full topology from choices, weights personal examples and never updates from validation labels",()=>{
 const source=sample(201),valid=sample(205),inputs=[{indices:[0],values:[1]},{indices:[1],values:[1]}];
 const personal={sample:{...source,source:"played" as const},chosen:0,inputs},teacher={sample:{...source,source:"search" as const},chosen:1,inputs};
 const validation=[{sample:valid,chosen:0,inputs:[{indices:[129],values:[1]},{indices:[],values:[]}]}];
 const original=JSON.stringify([personal,teacher,validation]);
 const a=fitTopologyRanker([personal,teacher],validation,3),b=fitTopologyRanker([personal,teacher],validation,1);
 expect(a[0]-a[1]).toBeGreaterThan(.5);expect(Math.abs(b[0]-b[1])).toBeLessThan(.01);expect(a[129]).toBe(0);
 expect(JSON.stringify([personal,teacher,validation])).toBe(original);expect(a).toEqual(fitTopologyRanker([personal,teacher],validation,3));
});
it("round-trips v3 topology weights independently of legacy v2 and lowers imitation loss",()=>{
 const data=prepareNeuralData([sample(201),sample(202),sample(205)],3).prepared,train=data.slice(0,2),val=data.slice(2);
 const base=fitTopologyRanker(train,val,2),model=createNeuralModel(42,3,base);
 expect(base).toHaveLength(130);expect(evaluateNeural(train,model).loss).toBeLessThan(evaluateNeural(train,createNeuralModel(42,3)).loss);
 expect(parseNeuralModel(JSON.parse(JSON.stringify(model)))).toEqual(model);
 expect(()=>parseNeuralModel({...model,baseWeights:Array(10).fill(0)})).toThrow();
 const state=newEpisode(9011),choices=placements(state),hidden=structuredClone(state);hidden.rng=2;hidden.queue=[...state.queue.slice(0,5),"I","I"];
 expect(neuralScores(model,state,choices)).toEqual(neuralScores(model,hidden,choices));
 const old=createNeuralModel(42,2);expect(parseNeuralModel(old)).toEqual(old);
});
it("trains standalone v3 and plays without ever invoking search or changing original labels",()=>{
 const samples=[sample(201),sample(205)],before=JSON.stringify(samples),models=[...trainLabModels("v3-test",samples,{kind:"neural",neuralVersion:3,recoveryCount:0,epochs:1,learningRate:.001,seed:42})],net=models.at(-1)!;
 expect(parseLabModel(JSON.parse(JSON.stringify(net)))).toEqual(net);expect(net.model.kind==="neural-placement"&&net.model.input).toBe("topology-ranker-v3");expect(JSON.stringify(samples)).toBe(before);
 const spy=vi.spyOn(search,"searchRightWell").mockImplementation(()=>{throw new Error("Search must be off");});
 try {const metrics=runEpisode(9101,10,DEFAULT_WEIGHTS,"test","test",undefined,undefined,true,net.model.kind==="neural-placement" ? net.model : undefined).metrics;expect(metrics.pieces).toBe(10);expect(spy).not.toHaveBeenCalled();} finally {spy.mockRestore();}
},10000);
