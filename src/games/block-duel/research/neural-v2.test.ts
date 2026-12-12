import {it,expect} from "vitest";
import {newEpisode,placements} from "./environment";
import {createNeuralModel,parseNeuralModel,neuralScores} from "./neural-model";
import {topologyInput} from "./topology-input";
import {observationFromState,prepareNeuralSample} from "./placement-observation";
import {sampleFromChoice,parseDataset,LAB_VERSION} from "./lab-data";
import {recoverySamples} from "./recovery-data";
import {searchRightWell} from "./right-well-search";
import {validationRollout,betterCheckpoint} from "./model-selection";
import {trainLabModels} from "./lab-training";
it("encodes stored and live topology identically and bounds the learned correction",()=>{
 const state=newEpisode(201);state.held="I";
 for(let y=20;y<24;y++) for(let x=0;x<9;x++) state.board[y][x]="G";
 const candidates=placements(state),sample=sampleFromChoice(201,state,candidates,0);
 expect(prepareNeuralSample(sample,2)!.inputs).toEqual(candidates.map(c=>topologyInput(observationFromState(state),c.state.board,c.features)));
 const base=[-2,-10,-1,-3,2,-100,-4,8,1,-.1],model=createNeuralModel(42,2,base);
 model.weights=model.weights.map(()=>10);
 neuralScores(model,state,candidates).forEach((score,i)=>expect(Math.abs(score-candidates[i].features.reduce((n,f,j)=>n+f*base[j],0))).toBeLessThanOrEqual(4.000001));
 const legacy=createNeuralModel(42,1);expect(parseNeuralModel(JSON.parse(JSON.stringify(legacy)))).toEqual(legacy);
 expect(neuralScores(legacy,state,candidates)).toEqual(neuralScores(parseNeuralModel(legacy),state,candidates));
});
it("labels student-visited states with search while preserving personal samples and split boundaries",()=>{
 const state=newEpisode(201),original=sampleFromChoice(201,state,placements(state),0),before=JSON.stringify(original),events:ReturnType<typeof sampleFromChoice>[]=[];
 const models=[...trainLabModels("recovery-test",[original,sampleFromChoice(205,newEpisode(205),placements(newEpisode(205)),0)],{kind:"neural",neuralVersion:2,epochs:1,learningRate:.001,seed:42,recoveryCount:10},e=>events.push(e.sample))];
 expect(events).toHaveLength(10);expect(events.filter(s=>s.split==="train")).toHaveLength(8);expect(JSON.stringify(original)).toBe(before);
 expect(parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:events})).toEqual(events);
 expect(events.every(s=>s.source==="search"&&s.search?.recovery&&!models.at(-1)!.selection!.seeds.includes(201))).toBe(true);
 const first=events[0],teacher=searchRightWell(newEpisode(first.seed),{depth:3,width:8});expect(first.candidates[first.chosen].id).toBe(teacher.choiceId);
 expect([...recoverySamples(createNeuralModel(42),"reserved",10,[30001],42)].every(e=>e.sample.seed!==30001)).toBe(true);
 const best=models.at(-1)!;expect(best.datasetId).toBe(models[0].datasetId);expect(best.trainCount+best.validationCount).toBe(12);
 const worse={...best,metrics:{...best.metrics,validationLoss:0},selection:{...best.selection!,score:0}};
 expect(betterCheckpoint(best,worse)).toBe(true);
},20000);
it("selects deterministically using only supplied validation seeds",()=>{
 const model=createNeuralModel(42),result=validationRollout(model,[205,210,215]);
 expect(result.seeds).toEqual([205,210]);expect(result).toEqual(validationRollout(model,[205,210,215]));expect(result).not.toHaveProperty("decisionMs");
});
