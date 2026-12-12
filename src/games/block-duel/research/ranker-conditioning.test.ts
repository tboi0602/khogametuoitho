import {it,expect} from "vitest";
import {fitTopologyRanker} from "./topology-training";
import {createNeuralModel,parseNeuralModel} from "./neural-model";
import {evaluateNeural,type PreparedNeuralSample} from "./neural-training";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice} from "./lab-data";

it("learns comparable tradeoffs for sparse small-scale features without changing inference inputs",()=>{
 const state=newEpisode(201),base=sampleFromChoice(201,state,placements(state),0);
 // Synthetic separable decisions: prefer a quad unless it creates a hole.
 // The normalized hole signal is 240 times smaller than the quad indicator.
 const training:PreparedNeuralSample[]=[
  {sample:base,chosen:1,inputs:[{indices:[],values:[]},{indices:[127],values:[1]}]},
  {sample:base,chosen:0,inputs:[{indices:[],values:[]},{indices:[127,135],values:[1,1/240]}]},
 ];
 const before=JSON.stringify(training),raw=fitTopologyRanker(training,training,1,4,"none"),conditioned=fitTopologyRanker(training,training,1,4,"train-rms");
 const rawLoss=evaluateNeural(training,createNeuralModel(0,4,raw)).loss,model=createNeuralModel(0,4,conditioned),loss=evaluateNeural(training,model).loss;
 expect(loss).toBeLessThan(rawLoss/10);expect(conditioned[127]).toBeGreaterThan(0);expect(conditioned[135]).toBeLessThan(-240*conditioned[127]);
 expect(parseNeuralModel(model)).toEqual(model);expect(JSON.stringify(training)).toBe(before);
});
