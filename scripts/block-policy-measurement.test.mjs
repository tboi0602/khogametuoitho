import {it} from 'node:test';
import assert from 'node:assert/strict';
import {measurePolicySeeds} from './block-policy-measurement.mjs';

it('restores seed order after out-of-order completion and preserves the full personal loss',async()=>{
 const job={seeds:[1,2,3,4,5],model:{weights:[7]}},before=structuredClone(job),completed=[];
 const dispatch=async part=>{await new Promise(r=>setTimeout(r,part.seeds[0]===1?10:0));completed.push(part.seeds[0]);return {rows:part.seeds.map(seed=>({seed,pieces:500})),personalLoss:1.25};};
 const result=await measurePolicySeeds(job,dispatch,2);
 assert.notEqual(completed[0],1);assert.deepEqual(result.rows.map(r=>r.seed),job.seeds);assert.equal(result.personalLoss,1.25);assert.deepEqual(job,before);
});
it('keeps the legacy dispatch untouched and rejects conflicting measurements',async()=>{
 const job={seeds:[1,2]},result={rows:[{seed:1},{seed:2}],personalLoss:2};let calls=0;
 assert.equal(await measurePolicySeeds(job,async value=>{calls++;assert.equal(value,job);return result;}),result);assert.equal(calls,1);
 await assert.rejects(measurePolicySeeds(job,async p=>({rows:p.seeds.map(seed=>({seed})),personalLoss:p.seeds[0]}),1),/disagree/);
 await assert.rejects(measurePolicySeeds(job,async()=>({rows:[{seed:99}],personalLoss:2}),1),/disagree/);
 await assert.rejects(measurePolicySeeds(job,async()=>result,0),/1–40/);
});
