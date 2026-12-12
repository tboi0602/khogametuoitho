// Reproducible local comparison using the same pure modules as the browser.
// Optional argv[3]: exported dataset JSON. Never writes back to the input.
import ts from "typescript";
import {mkdirSync,writeFileSync,readFileSync,existsSync} from "node:fs";
import {resolve} from "node:path";
import {createRequire} from "node:module";
import {createHash} from "node:crypto";
const root=process.cwd(),out=resolve(process.argv[2]??"research-runs/neural-comparison"),cache=resolve(".research-cache/neural");
if(existsSync(out)) throw new Error("Use a new output directory.");
const entry=["lab-training","neural-comparison","search-data"].map(name=>resolve(`src/games/block-duel/research/${name}.ts`));
const program=ts.createProgram(entry,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,strict:true,skipLibCheck:true,types:["node"],rootDir:resolve("src"),outDir:cache,noEmitOnError:true});
const diagnostics=ts.getPreEmitDiagnostics(program);
if(diagnostics.some(d=>d.category===ts.DiagnosticCategory.Error)) throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:x=>x,getCurrentDirectory:()=>root,getNewLine:()=>"\n"}));
program.emit();mkdirSync(cache,{recursive:true});writeFileSync(resolve(cache,"package.json"),'{"type":"commonjs"}');
const require=createRequire(import.meta.url),load=name=>require(resolve(cache,`games/block-duel/research/${name}.js`));
const {betterCheckpoint}=load("model-selection");
const {runEpisode}=load("episode"),{DEFAULT_WEIGHTS}=load("policy");
const {parseDataset,parseLabModel,validSeed,LAB_VERSION}=load("lab-data"),{trainLabModels}=load("lab-training"),{compareNeural}=load("neural-comparison"),{createSearchDataRun,nextSearchData}=load("search-data");
mkdirSync(out,{recursive:true});
let samples=[];
if(process.argv[3]) samples=parseDataset(JSON.parse(readFileSync(resolve(process.argv[3]),"utf8")));
else {
  let run=createSearchDataRun("controlled-search-teacher",300,4001,[],{depth:3,width:8});
  while(run.created<run.target) {const next=nextSearchData(run);samples.push(next.sample);run=next.run;if(run.created%50===0) process.stdout.write(`generated ${run.created}/${run.target}\n`);}
}
const config=process.argv[4] ? JSON.parse(readFileSync(resolve(process.argv[4]),"utf8")) : {};
let initialModel;
if(config.initialModel){const bytes=readFileSync(resolve(config.initialModel));initialModel=parseLabModel(JSON.parse(bytes));writeFileSync(resolve(out,"initial-model.json"),bytes);writeFileSync(resolve(out,"initial-model-provenance.json"),JSON.stringify({path:config.initialModel,id:initialModel.id,sha256:createHash("sha256").update(bytes).digest("hex"),optimizer:"Adam state restarts; learned base frozen; neural tensors retained"},null,2));}
let teacherValues,teacherValuesId,teacherFile;
if(config.teacherValues) {
  if(!process.argv[3])throw new Error("Teacher values require an explicit source dataset.");
  teacherFile=JSON.parse(readFileSync(resolve(config.teacherValues),"utf8"));
  if(teacherFile.kind!=="block-duel-teacher-values"||teacherFile.version!==1||!Array.isArray(teacherFile.rows)||teacherFile.rows.length>5000)throw new Error("Invalid teacher-value cache.");
  const inputSha=createHash('sha256').update(readFileSync(resolve(process.argv[3]))).digest('hex'),sameInput=inputSha===teacherFile.datasetSha256,byId=new Map(samples.map(s=>[s.id,s])),{teacherValueInputId}=load('distillation-targets');teacherValues=new Map();
  for(const row of teacherFile.rows){if(typeof row.id!=='string'||teacherValues.has(row.id)||!Array.isArray(row.candidateIds)||!Array.isArray(row.values)||row.candidateIds.length!==row.values.length||!row.values.every(v=>Number.isFinite(v)&&Math.abs(v)<=1000000))throw new Error('Invalid teacher values');const sample=byId.get(row.id),inputId=sample?teacherValueInputId(sample):row.inputId;if(sample?.source==='search'&&((row.inputId&&row.inputId!==inputId)||(!row.inputId&&!sameInput)))throw new Error('Teacher inputs changed; regenerate the unmatched values.');teacherValues.set(row.id,{...row,...(inputId?{inputId}:{})});}
  const numeric=[...teacherValues.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(r=>[r.id,r.candidateIds,r.values]);teacherValuesId=createHash('sha256').update(JSON.stringify(numeric)).digest('hex');
}
const additionalDataSeeds=config.additionalDataSeeds??[];
if(!Array.isArray(additionalDataSeeds)||!additionalDataSeeds.every(validSeed)||additionalDataSeeds.length>1000||(config.saveCheckpoints!==undefined&&typeof config.saveCheckpoints!=="boolean")) throw new Error("Invalid research provenance/checkpoint options.");
const evaluationSeeds=config.seeds??[19001,19002,19003],evaluationMaxPieces=config.maxPieces??100;
if(!Array.isArray(evaluationSeeds)||!evaluationSeeds.length||evaluationSeeds.length>10||new Set(evaluationSeeds).size!==evaluationSeeds.length||!evaluationSeeds.every(validSeed)||evaluationSeeds.some(seed=>additionalDataSeeds.includes(seed)||samples.some(s=>s.seed===seed))||!Number.isInteger(evaluationMaxPieces)||evaluationMaxPieces<10||evaluationMaxPieces>500) throw new Error("Use 1–10 fresh evaluation seeds and 10–500 pieces before training.");
if(config.saveCheckpoints) mkdirSync(resolve(out,"checkpoints"));
const options={kind:"neural",epochs:30,learningRate:.001,seed:42,personalWeight:2,neuralVersion:4,recoveryCount:120,...config.training},checkpoints=new Map(),recovery=[];let best=null;
if(initialModel){if(options.warmStartId&&options.warmStartId!==initialModel.id)throw new Error("Parent identity mismatch");options.warmStartId=initialModel.id;}
if(teacherValues){options.distillationTemperature??=4;options.teacherValuesId=teacherValuesId;writeFileSync(resolve(out,'teacher-values.json'),JSON.stringify({...teacherFile,numericValuesId:teacherValuesId,rows:[...teacherValues.values()]}));}
for(const generated of trainLabModels(config.id??out.split(/[\\/]/).at(-1).slice(0,60),samples,options,event=>{recovery.push(event.sample);if(event.created%20===0) process.stdout.write(`recovery ${event.created}/${event.target}\n`);},teacherValues,initialModel)) {
  const checkpoint={...generated,dataSeeds:[...new Set([...generated.dataSeeds,...additionalDataSeeds])]};
  checkpoints.set(checkpoint.id,checkpoint);
  if(checkpoint.model.kind==="neural-placement") {
    if(config.saveCheckpoints) writeFileSync(resolve(out,"checkpoints",`neural-${checkpoint.metrics.epoch}.json`),JSON.stringify(checkpoint,null,2));
    if(betterCheckpoint(checkpoint,best)) best=checkpoint;
    process.stdout.write(`epoch ${checkpoint.metrics.epoch}: train ${checkpoint.metrics.trainLoss.toFixed(3)}, val ${checkpoint.metrics.validationLoss.toFixed(3)}, rollout ${checkpoint.selection?.score?.toFixed(1)??"n/a"}\n`);
  }
}
const baseline=checkpoints.get(best.baselineId),seeds=evaluationSeeds,maxPieces=evaluationMaxPieces,search={depth:3,width:8};
if(!Array.isArray(seeds)||!seeds.length||seeds.length>10||new Set(seeds).size!==seeds.length||!seeds.every(validSeed)||seeds.some(seed=>best.dataSeeds.includes(seed)||samples.some(s=>s.seed===seed))||!Number.isInteger(maxPieces)||maxPieces<10||maxPieces>500) throw new Error("Use 1–10 fresh evaluation seeds and 10–500 pieces.");
parseLabModel(best);parseLabModel(baseline);
writeFileSync(resolve(out,"recovery.json"),JSON.stringify({kind:"block-duel-dataset",version:LAB_VERSION,samples:recovery},null,2));
writeFileSync(resolve(out,"training-dataset.json"),JSON.stringify({kind:"block-duel-dataset",version:LAB_VERSION,samples:[...samples,...recovery]}));
writeFileSync(resolve(out,"neural.json"),JSON.stringify(best,null,2));writeFileSync(resolve(out,"linear.json"),JSON.stringify(baseline,null,2));
const report={kind:"block-duel-neural-comparison",version:LAB_VERSION,input:process.argv[3]??"controlled search-only dataset",originalCount:samples.length,recoveryCount:recovery.length,selection:best.selection,sourceCounts:Object.fromEntries([...new Set(samples.map(s=>s.source))].map(source=>[source,samples.filter(s=>s.source===source).length])),excluded:best.excludedCount,options,checkpoint:best.id,baseline:baseline.id,datasetId:best.datasetId,trainCount:best.trainCount,validationCount:best.validationCount,seeds,maxPieces,search,status:"running",episodes:[]};
const standalone=function*(){for(const seed of seeds) {yield {...runEpisode(seed,maxPieces,DEFAULT_WEIGHTS,LAB_VERSION,"test",undefined,undefined,true,best.model).metrics,policy:"model",label:"Neural tự chơi"};yield {...runEpisode(seed,maxPieces,baseline.model.weights,LAB_VERSION,"test").metrics,policy:"linear",label:"Tuyến tính tự chơi"};}};
for(const row of (config.standalone ? standalone() : compareNeural(best,baseline,seeds,maxPieces,search))) {report.episodes.push(row);writeFileSync(resolve(out,"comparison.json"),JSON.stringify(report,null,2));process.stdout.write(JSON.stringify(row)+"\n");}
report.status="completed";writeFileSync(resolve(out,"comparison.json"),JSON.stringify(report,null,2));
process.stdout.write(`saved ${out}\n`);
