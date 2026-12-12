import {it,expect} from "vitest";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,parseDataset,parseLabModel,LAB_VERSION} from "./lab-data";
import {prepareNeuralSample,observationFromState,neuralInput,observationForSample} from "./placement-observation";
import {createNeuralModel,parseNeuralModel,neuralScores} from "./neural-model";
import {prepareNeuralData,trainNeuralEpochs,evaluateNeural} from "./neural-training";
import {trainLabModels} from "./lab-training";
import {compareNeural} from "./neural-comparison";
import {chooseModel,planWithModel} from "./model-decision";
function sample(seed:number) {const state=newEpisode(seed),candidates=placements(state);return sampleFromChoice(seed,state,candidates,candidates.findIndex(c=>c.actions[0]==="hold"));}
it("reconstructs exact candidate inputs from current data and old public IDs, including hold and clears",()=>{
  const state=newEpisode(201);state.held="I";
  for(let y=20;y<24;y++) for(let x=0;x<9;x++) state.board[y][x]="G";
  const candidates=placements(state),s=sampleFromChoice(201,state,candidates,0),prepared=prepareNeuralSample(s)!;
  expect(prepared.inputs).toEqual(candidates.map(c=>neuralInput(observationFromState(state),c.state.board,c.features)));
  const legacy={...s};delete legacy.observation;
  expect(prepareNeuralSample(legacy)?.inputs).toEqual(prepared.inputs);
  const tooOld={...legacy,id:legacy.id.split(":").slice(0,4).join(":")};
  expect(observationForSample(tooOld)).toBeNull();
  const before=JSON.stringify(tooOld);expect(prepareNeuralData([s,tooOld]).excluded).toBe(1);expect(JSON.stringify(tooOld)).toBe(before);
});
it("trains reproducibly with finite weights, lowers loss and imports neural checkpoints",()=>{
  const training=prepareNeuralData([sample(201),sample(202)]).prepared,validation=prepareNeuralData([sample(205)]).prepared;
  const before=evaluateNeural(training,createNeuralModel(42)).loss;
  const options={epochs:8,learningRate:.003,seed:42,personalWeight:2};
  const fit=()=>[...trainNeuralEpochs(training,validation,options)];
  const models=fit();expect(models).toEqual(fit());expect(models.at(-1)!.row.trainLoss).toBeLessThan(before);
  expect(parseNeuralModel(JSON.parse(JSON.stringify(models.at(-1)!.model)))).toEqual(models.at(-1)!.model);
  expect(()=>parseNeuralModel({...models[0].model,weights:[NaN]})).toThrow();
});
it("keeps the same eligible seeds and labels for neural and linear comparisons, preserving old data",()=>{
  const valid=sample(201),old={...sample(202),id:"old-data-without-context",observation:undefined},data=[valid,sample(205),old],copy=JSON.stringify(data);
  const parsed=parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:data});
  const checkpoints=[...trainLabModels("test",parsed,{kind:"neural",epochs:2,learningRate:.003,seed:42,personalWeight:2,recoveryCount:0})];
  expect(checkpoints).toHaveLength(3);const net=checkpoints.at(-1)!,baseline=checkpoints.find(m=>m.id===net.baselineId)!;
  expect(net.baselineId).toBe(baseline.id);expect(net.excludedCount).toBe(1);expect(net.datasetId).toBe(baseline.datasetId);
  expect(net.dataSeeds).toEqual([201,205]);expect(net.trainCount).toBe(1);expect(JSON.stringify(data)).toBe(copy);
  expect(parseLabModel(JSON.parse(JSON.stringify(net)))).toEqual(net);
  expect(()=>[...compareNeural(net,baseline,[201],1)]).toThrow(/Seed/);
  const rows=[...compareNeural(net,baseline,[9101],2,{depth:3,width:8})];
  expect(rows).toHaveLength(4);expect(rows.map(r=>r.policy)).toEqual(["model","linear","search","model-search"]);
  expect(rows.every(r=>r.pieces===2&&r.decisionMs>=0)).toBe(true);
},10000);
it("scores only public inputs and supports neural-guided hold search without mutating state",()=>{
  const state=newEpisode(9011),other=structuredClone(state),net=createNeuralModel(42),before=structuredClone(state);
  other.rng=123;other.queue=[...state.queue.slice(0,5),"I","I"];
  const candidates=placements(state),chosen=chooseModel(net,state,candidates);
  expect(chosen).toBeGreaterThanOrEqual(0);expect(neuralScores(net,state,candidates)).toEqual(neuralScores(net,other,candidates));
  expect(planWithModel(state,{depth:3,width:4},net)).toEqual(planWithModel(other,{depth:3,width:4},net));
  expect(state).toEqual(before);
});
