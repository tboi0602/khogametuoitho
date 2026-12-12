import {describe,it,expect} from "vitest";
import {newEpisode,placements} from "./environment";
import {openReplayCorrection,correctionSample} from "./replay-correction";
import {LAB_VERSION,parseDataset,splitDataset,sampleFromChoice} from "./lab-data";
import {trainEpochs} from "./training";

function replay(seed=9011) {
  const trace=[newEpisode(seed)],decisions:string[]=[];
  for(let i=0;i<3;i++) {const p=placements(trace.at(-1)!)[0];decisions.push(p.id);trace.push(p.state);}
  return {trace,decisions};
}
describe("replay corrections as supervision",()=>{
  it("uses the state before the selected piece rather than the board already changed by that piece",()=>{
    const {trace,decisions}=replay();const before=structuredClone(trace);
    const edit=openReplayCorrection(9011,trace,decisions,2,"model-1");
    expect(edit.before.pieces).toBe(1);expect(edit.piece).toBe(2);expect(edit.before).toEqual(trace[1]);
    const replacement=edit.originalIndex===0 ? 1 : 0;const sample=correctionSample(edit,replacement);
    expect(sample).toMatchObject({seed:9011,step:1,source:"correction",split:"train",chosen:replacement,correction:{policyId:"model-1",piece:2,originalChoice:decisions[1]}});
    expect(trace).toEqual(before);
    const parsed=parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:[sample]});expect(parsed).toEqual([sample]);
    const originalLabel=sampleFromChoice(9011,edit.before,edit.candidates,edit.originalIndex);
    expect(originalLabel.id).toBe(sample.id);
  });
  it("rejects frame zero, missing decisions, unchanged choices and forged correction metadata",()=>{
    const {trace,decisions}=replay();
    expect(()=>openReplayCorrection(9011,trace,decisions,0,"model-1")).toThrow();
    expect(()=>openReplayCorrection(9011,trace,[],1,"model-1")).toThrow();
    const edit=openReplayCorrection(9011,trace,decisions,1,"model-1");
    expect(()=>correctionSample(edit,edit.originalIndex)).toThrow();
    const sample=correctionSample(edit,edit.originalIndex===0 ? 1 : 0);
    expect(()=>parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:[{...sample,correction:{...sample.correction,piece:999}}]})).toThrow();
  });
  it("keeps validation seed corrections out of gradient updates and trains from new train corrections",()=>{
    const a=replay(101),b=replay(105);
    const trainEdit=openReplayCorrection(101,a.trace,a.decisions,1,"heuristic"),validEdit=openReplayCorrection(105,b.trace,b.decisions,1,"heuristic");
    const training=correctionSample(trainEdit,trainEdit.originalIndex===0 ? 1 : 0),validation=correctionSample(validEdit,validEdit.originalIndex===0 ? 1 : 0);
    const split=splitDataset([training,validation]);expect(split.training).toEqual([training]);expect(split.validation).toEqual([validation]);
    expect(trainEpochs(split.training,split.validation,{epochs:1,learningRate:.05,seed:42}).next().value?.row.epoch).toBe(1);
  });
  it("can correct the placement that caused top-out using its surviving predecessor frame",()=>{
    const initial=newEpisode(101);let current=initial;
    const trace=[current],decisions:string[]=[];
    for(let i=0;i<40&&current.status==="playing";i++) {const p=placements(current)[0];decisions.push(p.id);current=p.state;trace.push(current);}
    expect(current.status).toBe("lost");
    const edit=openReplayCorrection(101,trace,decisions,trace.length-1,"heuristic");
    expect(edit.before.status).toBe("playing");expect(edit.candidates[edit.originalIndex].state.status).toBe("lost");
  });
});
