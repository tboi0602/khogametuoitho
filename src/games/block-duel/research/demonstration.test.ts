import {it,expect} from "vitest";
import {Demonstration} from "./demonstration";
import {executePlacement,newEpisode,placements,FEATURE_NAMES} from "./environment";
import {LAB_VERSION,parseDataset,sampleFromChoice} from "./lab-data";
import {trainEpochs} from "./training";
import {act,createState} from "../logic/engine";
import {parseModel} from "./policy";

it("records hold at the pre-hold state and replays the learned action exactly",()=>{
  const demo=new Demonstration(201),initial=structuredClone(demo.state),next=demo.state.queue[0];
  demo.action("hold");demo.action("left");demo.action("drop");
  const turn=demo.turns[0],sample=turn.sample!;
  expect(turn.before).toEqual(initial);expect(turn.usedHold).toBe(true);
  expect(sample.source).toBe("played");expect(sample.candidates[sample.chosen].actions[0]).toBe("hold");
  expect(demo.state.held).toBe(initial.active.kind);
  const replay=structuredClone(initial);executePlacement(replay,sample.candidates[sample.chosen].actions);
  expect(replay.board).toEqual(demo.state.board);expect(replay.held).toBe(demo.state.held);expect(replay.queue).toEqual(demo.state.queue);
  expect(turn.after.board.flat().filter(cell=>cell===next)).toHaveLength(4);
  expect(parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:[sample]})).toEqual([sample]);
});
it("respects one hold per turn, then records swapping with an occupied hold",()=>{
  const demo=new Demonstration(201);demo.action("hold");const held=demo.state.held;
  demo.action("hold");expect(demo.state.held).toBe(held);demo.action("drop");
  demo.action("hold");demo.action("right");demo.action("drop");
  expect(demo.turns).toHaveLength(2);expect(demo.turns.every(t=>t.sample&&t.usedHold)).toBe(true);
  const options=placements(demo.turns[1].before);expect(options.some(c=>c.actions[0]==="hold")).toBe(true);
  demo.action("hold");expect(placements(demo.state).every(c=>c.actions[0]!=="hold")).toBe(true);
});
it("records gravity locks and undo restores the full pre-turn board, hold and queue",()=>{
  const demo=new Demonstration(205),initial=structuredClone(demo.state);
  demo.action("hold");demo.action("sonic");
  for(let i=0;i<12;i++) demo.tick(.05);
  expect(demo.turns).toHaveLength(1);expect(demo.turns[0].sample?.split).toBe("validation");
  demo.undo();expect(demo.state).toEqual(initial);expect(demo.turns).toHaveLength(0);
});
it("distinguishes held context in sample identity and trains finite hold features",()=>{
  const state=newEpisode(201),a=sampleFromChoice(201,state,placements(state),0);
  state.held="I";const b=sampleFromChoice(201,state,placements(state),0);expect(a.id).not.toBe(b.id);
  const make=(seed:number)=>{const demo=new Demonstration(seed);demo.action("hold");demo.action("drop");return demo.turns[0].sample!;};
  const result=[...trainEpochs([make(201)],[make(205)],{epochs:3,learningRate:.05,seed:42})];
  expect(result.at(-1)!.model.weights).toHaveLength(FEATURE_NAMES.length);
  expect(result.at(-1)!.model.weights.every(Number.isFinite)).toBe(true);
  expect(result.at(-1)!.model.weights[9]).not.toBe(0);
});
it("marks a tucked spin as unsupported instead of inventing a train label",()=>{
  const demo=new Demonstration(201),drill=createState({mode:"practice",seed:201,drill:"t-double"});act(drill,"start");
  demo.state=drill;demo.before=structuredClone(drill);
  demo.action("sonic");demo.action("cw");demo.action("drop");
  expect(demo.state.lastClear?.lines).toBe(2);expect(demo.turns).toHaveLength(1);
  expect(demo.turns[0].sample).toBeNull();
  expect(demo.before).toEqual(demo.state);
});
it("keeps eight-feature models and datasets importable without erasing old labels",()=>{
  const state=newEpisode(201),options=placements(state).filter(c=>c.actions[0]!=="hold"),sample=sampleFromChoice(201,state,options,0);
  const old={...sample,id:sample.id.split(":").slice(0,4).join(":"),candidates:sample.candidates.map(c=>({...c,features:c.features.slice(0,8)}))};
  const migrated=parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:[old]})[0];
  expect(migrated.id).toBe(old.id);expect(migrated.chosen).toBe(old.chosen);expect(migrated.candidates[0].features).toEqual(sample.candidates[0].features);
  expect(parseModel({schema:1,kind:"linear-placement",features:FEATURE_NAMES.slice(0,8),weights:[1,2,3,4,5,6,7,8]}).weights).toEqual([1,2,3,4,5,6,7,8,0,0]);
  expect(()=>executePlacement(newEpisode(201),["hold","hold","drop"])).toThrow();
});
