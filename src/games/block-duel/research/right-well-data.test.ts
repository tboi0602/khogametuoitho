import {it,expect} from "vitest";
import {generateRightWellData} from "./right-well-data";
import {newEpisode,placements,FEATURE_NAMES} from "./environment";
import {choose,RIGHT_WELL_WEIGHTS,parseModel} from "./policy";
import {LAB_VERSION,parseDataset,sampleFromChoice} from "./lab-data";

it("prefers an open right well and takes an available I quad",()=>{
  const state=newEpisode(101);
  state.active={kind:"I",rotation:0,x:3,y:0};
  for(let y=20;y<24;y++) for(let x=0;x<9;x++) state.board[y][x]="G";
  const options=placements(state),best=options[choose(options,RIGHT_WELL_WEIGHTS)];
  expect(best.state.lines).toBe(4);expect(best.features[7]).toBe(1);expect(best.features[6]).toBe(0);
});
it("generates reproducible 80/20 labels without touching reserved seeds",()=>{
  const batches=[...generateRightWellData(100,1001,[1001])],samples=batches.flatMap(b=>b.samples);
  expect(samples).toHaveLength(100);expect(samples.filter(s=>s.split==="train")).toHaveLength(80);
  expect(samples.every(s=>s.seed!==1001&&s.source==="generated"&&s.teacher==="right-well")).toBe(true);
  expect(parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples})).toEqual(samples);
  expect([...generateRightWellData(100,1001,[1001])]).toEqual(batches);
  expect(batches.at(-1)!.quads).toBeGreaterThan(0);
});
it("migrates legacy labels exactly and preserves legacy model scores",()=>{
  let state=newEpisode(101);
  for(let step=0;step<20;step++) {
    const options=placements(state).filter(c=>c.actions[0]!=="hold"),chosen=choose(options,RIGHT_WELL_WEIGHTS),sample=sampleFromChoice(101,state,options,chosen);
    const legacy={...sample,candidates:sample.candidates.map(c=>({...c,features:c.features.slice(0,6)}))};
    expect(parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:[legacy]})[0]).toEqual(sample);
    state=options[chosen].state;
  }
  const weights=[1,2,3,4,5,6];
  expect(parseModel({schema:1,kind:"linear-placement",features:FEATURE_NAMES.slice(0,6),weights}).weights).toEqual([...weights,0,0,0,0]);
  expect(weights).toHaveLength(6);
});
