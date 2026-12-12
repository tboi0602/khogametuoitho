import ts from 'typescript';
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
const cache=resolve('.research-cache/distill'),require=createRequire(import.meta.url),load=n=>require(resolve(cache,`games/block-duel/research/${n}.js`));
const save=(file,value)=>{writeFileSync(file+'.tmp',JSON.stringify(value));renameSync(file+'.tmp',file);};
if(!isMainThread) {
 const {newEpisode,placements}=load('environment'),{chooseModel}=load('model-decision'),{searchRightWell}=load('right-well-search'),{sampleFromChoice}=load('lab-data'),{seededRandom}=load('policy');
 parentPort.on('message',seed=>{try {
  const {config,student}=workerData,random=seededRandom(seed),samples=[];let state=newEpisode(seed);
  while(state.status==='playing'&&state.pieces<config.maxPieces&&samples.length<config.perSeed) {
   const candidates=placements(state),labeling=state.pieces>=config.startPiece&&state.pieces%config.labelEvery===0,expert=config.behaviorPolicy==='teacher';
   const teacher=expert||labeling ? searchRightWell(state,config.search) : null,chosen=teacher ? candidates.findIndex(c=>c.id===teacher.choiceId) : -1;
   if(teacher&&chosen<0)throw new Error('Teacher choice missing from exact engine candidates.');
   let behavior=expert ? chosen : chooseModel(student.model,state,candidates);
   if(labeling) {
    if(!expert&&random()<config.teacherBehaviorRate)behavior=chosen;
    samples.push({...sampleFromChoice(seed,state,candidates,chosen),source:'search',search:{runId:config.id,depth:config.search.depth,width:8,recovery:!expert,studentId:expert ? undefined : student.id,behaviorChoice:candidates[behavior].id}});
   }
   state=candidates[behavior].state;
  }
  parentPort.postMessage({seed,samples,pieces:state.pieces,status:state.status});
 }catch(e){parentPort.postMessage({seed,error:String(e)});}});
}else {
 const config=JSON.parse(readFileSync(process.argv[2],'utf8')),out=resolve(config.output),hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
 if(existsSync(out))throw new Error('Use a fresh output directory; completed seed chunks are kept separately.');
 const program=ts.createProgram(['lab-data','model-decision','right-well-search'].map(n=>resolve(`src/games/block-duel/research/${n}.ts`)),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,strict:true,skipLibCheck:true,types:['node'],rootDir:resolve('src'),outDir:cache,noEmitOnError:true});
 const diagnostics=ts.getPreEmitDiagnostics(program);if(diagnostics.some(d=>d.category===1))throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:x=>x,getCurrentDirectory:()=>process.cwd(),getNewLine:()=>"\n"}));program.emit();mkdirSync(cache,{recursive:true});writeFileSync(resolve(cache,'package.json'),JSON.stringify({type:'commonjs'}));
 const {parseLabModel,parseDataset,LAB_VERSION,validSeed,MAX_SAMPLES}=load('lab-data'),student=parseLabModel(JSON.parse(readFileSync(config.model,'utf8'))),original=JSON.parse(readFileSync(config.dataset,'utf8')),old=parseDataset(original),reserved=new Set([...student.dataSeeds,...old.map(s=>s.seed),...(config.forbiddenSeeds??[])]);
 if(typeof config.id!=='string'||!config.id.length||config.id.length>100||!Array.isArray(config.seeds)||!config.seeds.length||config.seeds.length>100||new Set(config.seeds).size!==config.seeds.length||config.seeds.some(s=>!validSeed(s)||reserved.has(s))||!Number.isInteger(config.workers)||config.workers<1||config.workers>8||!Number.isInteger(config.maxPieces)||config.maxPieces<10||config.maxPieces>500||!Number.isInteger(config.perSeed)||config.perSeed<1||config.perSeed>100||!Number.isInteger(config.labelEvery)||config.labelEvery<1||config.labelEvery>50||!Number.isInteger(config.startPiece)||config.startPiece<0||config.startPiece>=config.maxPieces||!Number.isFinite(config.teacherBehaviorRate)||config.teacherBehaviorRate<0||config.teacherBehaviorRate>1||![3,4].includes(config.search?.depth)||config.search.width!==8||old.length+config.seeds.length*config.perSeed>MAX_SAMPLES)throw new Error('Invalid or overlapping curriculum configuration.');
 if(config.behaviorPolicy!==undefined&&!['student-mixture','teacher'].includes(config.behaviorPolicy))throw new Error('Unknown curriculum behavior policy.');
 const inputHash=hash(config.dataset);mkdirSync(out,{recursive:true});save(resolve(out,'config.json'),config);save(resolve(out,'provenance.json'),{datasetSha256:inputHash,studentSha256:hash(config.model),studentId:student.id,seeds:config.seeds,labelsFromSearch:true,studentStandaloneBetweenLabels:config.behaviorPolicy!=='teacher',studentUsedForBehavior:config.behaviorPolicy!=='teacher',expertAtEveryStep:config.behaviorPolicy==='teacher'});
 const queue=[...config.seeds],chunks=[],workers=Array.from({length:config.workers},()=>new Worker(new URL(import.meta.url),{workerData:{config,student}}));
 try {await Promise.all(workers.map(w=>new Promise((resolve,reject)=>{const next=()=>{const seed=queue.shift();if(seed===undefined){resolve();return;}w.postMessage(seed);};w.on('error',reject);w.on('message',row=>{try {
  if(row.error)throw new Error(row.error);parseDataset({kind:'block-duel-dataset',version:LAB_VERSION,samples:row.samples});save(resolvePath('seed-'+row.seed+'.json'),row);chunks.push(row);save(resolvePath('progress.json'),{status:'running',completedSeeds:chunks.map(c=>c.seed),created:chunks.reduce((n,c)=>n+c.samples.length,0),targetMaximum:config.seeds.length*config.perSeed});console.log(JSON.stringify({completed:chunks.length,total:config.seeds.length,seed:row.seed,created:row.samples.length,lastPiece:row.pieces,status:row.status}));next();
 }catch(e){reject(e);}});next();})));}finally{await Promise.all(workers.map(w=>w.terminate()));}
 function resolvePath(name){return resolve(out,name);}
 const added=chunks.sort((a,b)=>a.seed-b.seed).flatMap(c=>c.samples),combined=[...original.samples,...added];parseDataset({kind:'block-duel-dataset',version:LAB_VERSION,samples:combined});if(hash(config.dataset)!==inputHash)throw new Error('Input dataset changed during collection.');
 save(resolvePath('new-search-labels.json'),{kind:'block-duel-dataset',version:LAB_VERSION,samples:added});save(resolvePath('training-dataset.json'),{kind:'block-duel-dataset',version:LAB_VERSION,samples:combined});save(resolvePath('completed.json'),{status:'completed',originalCount:original.samples.length,added:added.length,total:combined.length,train:added.filter(s=>s.split==='train').length,validation:added.filter(s=>s.split==='validation').length,lateSamples:added.filter(s=>s.step>=200).length,originalDatasetSha256:inputHash});console.log(JSON.stringify({status:'completed',samples:added.length,output:out}));
 save(resolvePath('progress.json'),{status:'completed',completedSeeds:chunks.map(c=>c.seed),created:added.length,targetMaximum:config.seeds.length*config.perSeed});
}
