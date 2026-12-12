import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';

// Paired, seed-level evaluation only. This script never changes model weights.
const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(existsSync(config.output))throw new Error('Use a fresh report output.');
const plan=JSON.parse(readFileSync(config.plan,'utf8'));
const seeds=plan.seeds??[...plan.primarySeeds,...plan.confirmationSeeds];
const budget=plan.maxPieces;
if(!Array.isArray(seeds)||seeds.length<2||new Set(seeds).size!==seeds.length||!seeds.every(s=>Number.isInteger(s)&&s>=0&&s<=2147483647)||!Number.isInteger(budget)||budget<10||budget>2000)throw new Error('Invalid predeclared holdout plan.');
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const candidate=JSON.parse(readFileSync(config.model,'utf8'));
if(hash(config.model)!==plan.modelSha256)throw new Error('Model differs from frozen holdout plan.');
const paths=[...new Set([...config.candidateReports,...config.baselineReports])],reports=paths.map(path=>({path,...JSON.parse(readFileSync(path,'utf8'))}));
if(reports.some(r=>r.status!=='completed'||r.configuration.maxPieces!==budget))throw new Error('Every input evaluation must be completed at the planned budget.');
const labels=[config.candidateLabel,...config.baselineLabels];
if(labels.length<2||new Set(labels).size!==labels.length)throw new Error('Use distinct candidate/baseline labels.');
const data=new Map(labels.map(label=>[label,new Map()]));
for(const report of reports)for(const label of labels) {
 const mode=report.configuration.modes.find(m=>m.label===label);
 const rows=report.rows.filter(r=>r.label===label);
 if(!rows.length)continue;
 if(!mode||!Array.isArray(report.configuration.seeds)||new Set(report.configuration.seeds).size!==report.configuration.seeds.length||rows.length!==report.configuration.seeds.length||rows.some(r=>!report.configuration.seeds.includes(r.seed)))throw new Error('Rows must match the complete recorded mode and seed configuration.');
 if(label===config.candidateLabel) {
  const snapshot=report.models.find(m=>m.label===label)?.checkpoint;
  if(mode.search||!snapshot||JSON.stringify(snapshot.model)!==JSON.stringify(candidate.model)||JSON.stringify(snapshot.dataSeeds)!==JSON.stringify(candidate.dataSeeds))throw new Error('Candidate must be the same frozen standalone model in every report.');
  if(seeds.some(s=>snapshot.dataSeeds.includes(s)))throw new Error('Holdout seed used during model training/selection.');
 }else if(!mode.search||![3,4].includes(mode.search.depth)||mode.search.width!==8||mode.model)throw new Error('Use the documented search baselines.');
 for(const row of rows) {
  if(!seeds.includes(row.seed)||data.get(label).has(row.seed)||!Number.isInteger(row.pieces)||row.pieces<1||row.pieces>budget||!Number.isInteger(row.quads)||row.quads<0||row.quads>Math.floor(row.pieces/10)+3||!Number.isFinite(row.openWellRate)||row.openWellRate<0||row.openWellRate>1||typeof row.capped!=='boolean')throw new Error('Invalid, duplicate or unplanned evaluation row.');
  data.get(label).set(row.seed,row);
 }
}
if([...data.values()].some(rows=>rows.size!==seeds.length))throw new Error('Every label must cover exactly the same complete holdout seeds.');
const summarize=label=>{
 const rows=seeds.map(s=>data.get(label).get(s)),pieces=rows.reduce((n,r)=>n+r.pieces,0),well=rows.reduce((n,r)=>n+r.pieces*r.openWellRate,0);
 return {label,episodes:rows.length,pieces,budgetPieces:rows.length*budget,quads:rows.reduce((n,r)=>n+r.quads,0),openWellPerPlayedPiece:well/pieces,openWellPerBudgetPiece:well/(rows.length*budget),earlyLosses:rows.filter(r=>!r.capped||r.pieces<budget).map(r=>({seed:r.seed,pieces:r.pieces})),minimumPieces:Math.min(...rows.map(r=>r.pieces))};
};
let randomState=77129;
const random=()=>{randomState^=randomState<<13;randomState^=randomState>>>17;randomState^=randomState<<5;return(randomState>>>0)/4294967296;};
const paired=baseline=>{
 const differences=seeds.map(seed=>{const a=data.get(config.candidateLabel).get(seed),b=data.get(baseline).get(seed);return {quads:a.quads-b.quads,well:(a.pieces*a.openWellRate-b.pieces*b.openWellRate)/budget};});
 const quads=[],well=[];
 for(let repeat=0;repeat<20000;repeat++) {let q=0,w=0;for(let i=0;i<seeds.length;i++){const d=differences[Math.floor(random()*seeds.length)];q+=d.quads;w+=d.well;}quads.push(q/seeds.length);well.push(w/seeds.length);}
 quads.sort((a,b)=>a-b);well.sort((a,b)=>a-b);
 return {baseline,meanQuadDifference:differences.reduce((n,d)=>n+d.quads,0)/seeds.length,quadDifference95:[quads[500],quads[19499]],meanWellDifference:differences.reduce((n,d)=>n+d.well,0)/seeds.length,wellDifference95:[well[500],well[19499]],quadWins: differences.filter(d=>d.quads>0).length,quadTies:differences.filter(d=>d.quads===0).length,quadLosses:differences.filter(d=>d.quads<0).length};
};
const summary=labels.map(summarize),comparisons=config.baselineLabels.map(paired);
const gates={survivedEveryPlannedPiece:summary[0].earlyLosses.length===0,moreQuadsThanEveryBaseline:comparisons.every(c=>c.quadDifference95[0]>0),moreOpenWellThanEveryBaseline:comparisons.every(c=>c.wellDifference95[0]>0)};
const result={status:Object.values(gates).every(Boolean)?'passed-heldout-comparison':'not-passed',scope:'These heldout seeds, fixed piece budget, standalone neural versus search depths 3/4 width8; not universal superiority.',searchAtInference:false,modelSha256:hash(config.model),seeds,maxPieces:budget,gates,summary,comparisons,statistics:{method:'paired percentile bootstrap of seed-level differences',resamples:20000,randomSeed:77129,confidence:.95,intervalScope:'Each difference separately; not a simultaneous family-wise confidence claim.',wellDenominator:'planned piece budget; early death never increases coverage'},inputs:Object.fromEntries([config.plan,config.model,...paths].map(p=>[p,hash(p)]))};
writeFileSync(config.output,JSON.stringify(result,null,2));
console.log(JSON.stringify({status:result.status,gates,summary,comparisons},null,2));
