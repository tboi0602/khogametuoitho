import {it,expect} from "vitest";
import {newEpisode,placements} from "./environment";
import {observationFromState} from "./placement-observation";
import {publicAfterContext,publicAfterState} from "./public-after-state";
import {sampleFromChoice} from "./lab-data";
import {teacherRootValues} from "./teacher-root-values";
import {searchRightWell} from "./right-well-search";

it("reconstructs colors, spawn and hold transitions exactly while masking unseen preview pieces",()=>{
 for(const held of [null,"I"] as const){const state=newEpisode(201);state.held=held;
  for(let y=20;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";
  const observation=observationFromState(state);
  for(const choice of placements(state)) {const context=publicAfterContext(observation,choice.actions[0]==="hold"),rebuilt=publicAfterState(observation,choice);
   expect(rebuilt.board).toEqual(choice.state.board);expect(rebuilt.status).toBe(choice.state.status);
   if(rebuilt.status==="playing")expect(rebuilt.active).toEqual(choice.state.active);
   expect(rebuilt.held).toBe(choice.state.held);expect(rebuilt.queue.slice(0,context.next.length)).toEqual(choice.state.queue.slice(0,context.next.length));expect(rebuilt.queue.slice(context.next.length)).toEqual(Array(16-context.next.length).fill("O"));
  }
 }
});

it("teaches the same complete-root continuation from public state as from masked engine state",()=>{
 const state=newEpisode(201),choices=placements(state).filter((_,i)=>i%11===0).slice(0,3),sample=sampleFromChoice(201,state,choices,0),before=JSON.stringify(sample),values=teacherRootValues(sample);
 choices.forEach((choice,i)=>{const masked=structuredClone(choice.state),known=publicAfterContext(observationFromState(state),choice.actions[0]==="hold").next;masked.queue=[...known,...Array(16-known.length).fill("O")];masked.rng=1;
  const reward=(choice.features[7] ? 34 : choice.features[4]*4*1.2)-(choice.actions[0]==="hold" ? .05 : 0),expected=reward+searchRightWell(masked,{depth:2,width:8}).ranked[0].value;
  expect(values[i]).toBeCloseTo(expected,10);
 });
 expect(JSON.stringify(sample)).toBe(before);
 const other=structuredClone(sample);other.seed=999999;expect(teacherRootValues(other)).toEqual(values);
});

it("supports a four-piece offline teacher without playing the unseen queue after either kind of hold",()=>{
 for(const held of [null,"I"] as const){
  const state=newEpisode(201);state.held=held;
  const all=placements(state),choices=[all.find(c=>c.actions[0]!=="hold")!,all.find(c=>c.actions[0]==="hold")!],sample=sampleFromChoice(201,state,choices,0),values=teacherRootValues(sample,4);
  expect(teacherRootValues(sample)).toEqual(teacherRootValues(sample,3));
  choices.forEach((choice,i)=>{
   const known=publicAfterContext(observationFromState(state),choice.actions[0]==="hold").next;
   for(const padding of ["I","O"] as const){const masked=structuredClone(choice.state);masked.queue=[...known,...Array(16-known.length).fill(padding)];masked.rng=98765;
    const reward=(choice.features[7] ? 34 : choice.features[4]*4*1.2)-(choice.actions[0]==="hold" ? .05 : 0);
    expect(values[i]).toBeCloseTo(reward+searchRightWell(masked,{depth:3,width:8}).ranked[0].value,10);
   }
  });
 }
});
