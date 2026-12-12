// Split independent seeds across workers without changing their order or the
// model's personal-example loss. Timing is diagnostic, never a fitness input.
export async function measurePolicySeeds(job,dispatch,batchSize) {
 if(batchSize===undefined)return dispatch(job);
 if(!Number.isInteger(batchSize)||batchSize<1||batchSize>40)throw new Error('Seed job size must be 1–40.');
 const chunks=[];
 for(let start=0;start<job.seeds.length;start+=batchSize)chunks.push(job.seeds.slice(start,start+batchSize));
 if(!chunks.length)throw new Error('Measurement requires seeds.');
 const results=await Promise.all(chunks.map(seeds=>dispatch({...job,seeds})));
 const personalLoss=results[0].personalLoss;
 if(!Number.isFinite(personalLoss)||results.some((r,i)=>!Number.isFinite(r.personalLoss)||Math.abs(r.personalLoss-personalLoss)>1e-10||r.rows.length!==chunks[i].length||r.rows.some((row,j)=>row.seed!==chunks[i][j])))throw new Error('Parallel measurements disagree on seed order or personal loss.');
 return {...results[0],rows:results.flatMap(r=>r.rows),personalLoss};
}
