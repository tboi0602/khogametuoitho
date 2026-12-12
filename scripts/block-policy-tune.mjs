import ts from "typescript";
import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync} from "node:fs";
import {resolve,dirname,sep} from "node:path";
import {createRequire} from "node:module";
import {Worker,isMainThread,parentPort,workerData} from "node:worker_threads";
import {createHash} from "node:crypto";
import {measurePolicySeeds} from "./block-policy-measurement.mjs";
const require=createRequire(import.meta.url),root=process.cwd(),cache=resolve('.research-cache/policy');
const writeArtifact=(path,text)=>{writeFileSync(path+'.tmp',text);renameSync(path+'.tmp',path);};
const load=name=>require(resolve(cache,`games/block-duel/research/${name}.js`));
if(!isMainThread) {
 const {runEpisode}=load('episode'),{DEFAULT_WEIGHTS}=load('policy'),{prepareNeuralData,evaluateNeural}=load('neural-training');
 const personal=prepareNeuralData(workerData.personal,workerData.neuralVersion).prepared;
 parentPort.on('message',job=>{try {const rows=job.seeds.map(seed=>runEpisode(seed,job.maxPieces,DEFAULT_WEIGHTS,'policy-refinement','train',undefined,job.search,job.search ? false : true,job.search ? undefined : job.model).metrics),personalLoss=personal.length&&job.model ? evaluateNeural(personal,job.model).loss : 0;parentPort.postMessage({id:job.id,rows,personalLoss});}catch(e){parentPort.postMessage({id:job.id,error:String(e)});}});
} else {
 const config=JSON.parse(readFileSync(resolve(process.argv[2]),'utf8')),out=resolve(config.output);
 if(config.seedJobSize!==undefined&&(!Number.isInteger(config.seedJobSize)||config.seedJobSize<1||config.seedJobSize>40))throw new Error('Seed job size must be 1–40.');
 if(existsSync(out)) throw new Error('Use a new output directory.');
 const program=ts.createProgram(['policy-refinement','lab-training'].map(n=>resolve(`src/games/block-duel/research/${n}.ts`)),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,strict:true,skipLibCheck:true,types:['node'],rootDir:resolve('src'),outDir:cache,noEmitOnError:true});
 const diagnostics=ts.getPreEmitDiagnostics(program);if(diagnostics.some(d=>d.category===ts.DiagnosticCategory.Error)) throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:x=>x,getCurrentDirectory:()=>root,getNewLine:()=>"\n"}));program.emit();mkdirSync(cache,{recursive:true});writeFileSync(resolve(cache,'package.json'),'{"type":"commonjs"}');
 const {parseLabModel,parseDataset,datasetId,canonicalDatasetId}=load('lab-data'),{initialRefinement,refinementProposals,advanceRefinement,refinementFitness,refinementTrainingSeeds,validateRefinement}=load('policy-refinement');
 const base=parseLabModel(JSON.parse(readFileSync(config.model,'utf8'))),samples=parseDataset(JSON.parse(readFileSync(config.dataset,'utf8'))),options=config.options;
 validateRefinement(options,[...new Set([...base.dataSeeds,...samples.map(s=>s.seed)])]);
 const neuralVersion=base.model.input==='well-after-context-v6'?6:base.model.input==='well-context-v5'?5:4;
 const {prepareNeuralData,evaluateNeural}=load('neural-training'),metricFile=JSON.parse(readFileSync(config.metricsDataset??config.dataset,'utf8')),metricSamples=parseDataset(metricFile),prepared=prepareNeuralData(metricSamples,neuralVersion).prepared;
 if(base.datasetCanonicalId ? canonicalDatasetId(prepared.map(s=>s.sample))!==base.datasetCanonicalId : datasetId(prepareNeuralData(metricFile.samples,neuralVersion).prepared.map(s=>s.sample))!==base.datasetId) throw new Error('metricsDataset must match the model training dataset.');
 const trainMetrics=prepared.filter(s=>s.sample.split==='train'),valMetrics=prepared.filter(s=>s.sample.split==='validation');
 const paired=config.baseline ? parseLabModel(JSON.parse(readFileSync(config.baseline,'utf8'))) : null;
 if(paired&&paired.datasetId!==base.datasetId) throw new Error('Wrong paired baseline.');
 const pairedId=paired ? `${config.id}-linear` : base.baselineId;
 const metricsFor=model=>{const train=evaluateNeural(trainMetrics,model),val=evaluateNeural(valMetrics,model);return {epoch:base.metrics.epoch,trainLoss:train.loss,validationLoss:val.loss,validationAccuracy:val.accuracy};};
 const personal=samples.filter(s=>s.split==='train'&&['played','human','correction'].includes(s.source));
 mkdirSync(out,{recursive:true});writeArtifact(resolve(out,'config.json'),JSON.stringify(config,null,2));
 writeArtifact(resolve(out,'parent.json'),JSON.stringify(base,null,2));
 const sourcePaths=[...program.getSourceFiles().filter(f=>resolve(f.fileName).startsWith(resolve('src')+sep)).map(f=>resolve(f.fileName)),resolve('scripts/block-policy-tune.mjs'),resolve('scripts/block-policy-measurement.mjs'),resolve(config.model),resolve(config.dataset),resolve(config.metricsDataset??config.dataset)];
 writeArtifact(resolve(out,'source-hashes.json'),JSON.stringify(Object.fromEntries([...new Set(sourcePaths)].map(path=>[path,createHash('sha256').update(readFileSync(path)).digest('hex')])),null,2));
 const workers=Array.from({length:config.workers??4},()=>new Worker(new URL(import.meta.url),{workerData:{personal,neuralVersion}})),idle=[...workers],queue=[];let serial=0;
 const dispatch=job=>new Promise((resolve,reject)=>{queue.push({job:{...job,id:++serial},resolve,reject});pump();});
 const execute=job=>measurePolicySeeds(job,dispatch,config.seedJobSize);
 function pump(){while(idle.length&&queue.length){const w=idle.shift(),item=queue.shift();const onMessage=result=>{w.off('message',onMessage);w.off('error',onError);idle.push(w);if(result.error)item.reject(new Error(result.error));else item.resolve(result);pump();},onError=e=>{w.off('message',onMessage);item.reject(e);};w.once('message',onMessage);w.once('error',onError);w.postMessage(item.job);}}
 let state=initialRefinement(options),best=base,bestFitness=-Infinity;let history=[];
 if(config.resume) {
  const priorConfig=JSON.parse(readFileSync(resolve(dirname(config.resume),'config.json'),'utf8')),progress=JSON.parse(readFileSync(config.resume,'utf8'));
  if(JSON.stringify(priorConfig.options)!==JSON.stringify(options)||priorConfig.model!==config.model||priorConfig.dataset!==config.dataset) throw new Error('Resume configuration must match the original run.');
  state=progress.state;history=progress.history;best=parseLabModel(JSON.parse(readFileSync(resolve(dirname(config.resume),'neural.json'),'utf8')));bestFitness=best.refinement.fitness;
  if(!Number.isInteger(state.generation)||state.generation<0||state.generation>options.generations||![state.mean,state.deviation,state.champion].every(a=>Array.isArray(a)&&a.length===initialRefinement(options).mean.length&&a.every(Number.isFinite))||state.deviation.some(v=>v<=0)) throw new Error('Invalid resume state.');
 }
 if(paired) writeArtifact(resolve(out,'linear.json'),JSON.stringify({...paired,id:pairedId,name:`Linear đối chiếu ${config.id}`},null,2));
 try {
 const validationMaxPieces=options.validationMaxPieces??options.maxPieces,anchor=await execute({model:base.model,seeds:options.validationSeeds,maxPieces:validationMaxPieces});const anchorLoss=anchor.personalLoss;
 writeArtifact(resolve(out,'anchor-validation.json'),JSON.stringify({modelId:base.id,seeds:options.validationSeeds,maxPieces:validationMaxPieces,rows:anchor.rows,personalLoss:anchorLoss},null,2));
 if(!config.resume) bestFitness=refinementFitness(anchor.rows,validationMaxPieces,anchorLoss,anchorLoss,options);
 const record=(model,metrics,generation)=>({...base,id:`${config.id}-policy-${generation}`,name:`${config.name??"Neural v4"} · tự chơi vòng ${generation}`,model,baselineId:pairedId,datasetCanonicalId:canonicalDatasetId(prepared.map(s=>s.sample)),metrics:metricsFor(model),dataSeeds:[...new Set([...base.dataSeeds,...options.seeds,...options.validationSeeds])],refinement:{schema:1,baseId:base.id,generation,options,fitness:metrics.fitness,personalLoss:metrics.personalLoss},selection:undefined});
 if(!config.resume) best=record(base.model,{fitness:bestFitness,personalLoss:anchorLoss},0);else best={...best,baselineId:pairedId,datasetCanonicalId:canonicalDatasetId(prepared.map(s=>s.sample)),metrics:metricsFor(best.model)};writeArtifact(resolve(out,'neural.json'),JSON.stringify(best,null,2));
 writeArtifact(resolve(out,'progress.json'),JSON.stringify({state,history,best:best.id},null,2));
 for(let generation=state.generation;generation<options.generations;generation++) {
  const proposals=refinementProposals(base.model,state,options,best.model),measured=await Promise.all(proposals.map(async p=>{const result=await execute({model:p.model,seeds:refinementTrainingSeeds(options,generation),maxPieces:options.maxPieces});return {index:p.index,fitness:refinementFitness(result.rows,options.maxPieces,result.personalLoss,anchorLoss,options),...result};}));
  const top=[...measured].sort((a,b)=>b.fitness-a.fitness).slice(0,2);state=advanceRefinement(state,proposals,measured);
  const candidates=await Promise.all(top.map(async m=>{const p=proposals[m.index],result=await execute({model:p.model,seeds:options.validationSeeds,maxPieces:validationMaxPieces});return {proposal:p,fitness:refinementFitness(result.rows,validationMaxPieces,result.personalLoss,anchorLoss,options),...result};}));
  for(const c of candidates) if(c.fitness>bestFitness) {bestFitness=c.fitness;best=record(c.proposal.model,c,generation+1);writeArtifact(resolve(out,'neural.json'),JSON.stringify(best,null,2));writeArtifact(resolve(out,`checkpoint-${generation+1}.json`),JSON.stringify(best,null,2));}
  const row={generation:generation+1,train:top.map(m=>({fitness:m.fitness,rows:m.rows,personalLoss:m.personalLoss})),validation:candidates.map(c=>({fitness:c.fitness,rows:c.rows,personalLoss:c.personalLoss})),bestFitness};history.push(row);
  writeArtifact(resolve(out,'progress.json'),JSON.stringify({state,history,best:best.id},null,2));console.log(JSON.stringify({generation:generation+1,train:top[0].fitness,bestValidation:bestFitness,validation:candidates.map(c=>({quads:c.rows.reduce((n,r)=>n+r.quads,0),well:c.rows.reduce((n,r)=>n+r.openWellRate,0)/c.rows.length,pieces:c.rows.reduce((n,r)=>n+r.pieces,0)}))}));
 }
 parseLabModel(best);writeArtifact(resolve(out,'completed.json'),JSON.stringify({status:'completed',best:best.id,bestFitness},null,2));
 }finally {await Promise.all(workers.map(w=>w.terminate()));}
}
