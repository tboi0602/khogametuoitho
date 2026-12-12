// Corrective DAgger labels: teacher checks every decision; original JSON is read-only.
import ts from 'typescript';
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,renameSync,copyFileSync} from 'node:fs';
import {resolve,join,sep,dirname,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';

const cache=resolve('.research-cache/corrective-data'),require=createRequire(import.meta.url),load=n=>require(join(cache,`games/block-duel/research/${n}.js`));
const read=p=>JSON.parse(readFileSync(p,'utf8')),hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const save=(p,x)=>{writeFileSync(p+'.tmp',JSON.stringify(x));renameSync(p+'.tmp',p);};
if(!isMainThread){
 const {correctiveEpisode}=load('corrective-data');
 parentPort.on('message',seed=>{try{parentPort.postMessage(correctiveEpisode(workerData.student,{...workerData.config,runId:workerData.config.id,seed}));}catch(e){parentPort.postMessage({error:String(e)});}});
}else{
 const config=read(process.argv[2]),out=resolve(config.output),program=ts.createProgram([resolve('src/games/block-duel/research/corrective-data.ts')],{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,strict:true,skipLibCheck:true,types:['node'],rootDir:resolve('src'),outDir:cache,noEmitOnError:true}),diagnostics=ts.getPreEmitDiagnostics(program);
 if(diagnostics.some(d=>d.category===1))throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:x=>x,getCurrentDirectory:()=>process.cwd(),getNewLine:()=>"\n"}));
 program.emit();mkdirSync(cache,{recursive:true});writeFileSync(join(cache,'package.json'),'{"type":"commonjs"}');
 const {parseDataset,parseLabModel,validSeed,LAB_VERSION,MAX_SAMPLES}=load('lab-data'),student=parseLabModel(read(config.model)),original=read(config.dataset),old=parseDataset(original),gold=read(config.originalDataset);parseDataset(gold);
 if(student.model.kind!=='neural-placement'||!Number.isInteger(config.workers)||config.workers<1||config.workers>8||!Array.isArray(config.seeds)||!config.seeds.length||config.seeds.length>64||new Set(config.seeds).size!==config.seeds.length||!config.seeds.every(validSeed)||config.seeds.some(s=>student.dataSeeds.includes(s)||old.some(p=>p.seed===s))||!Number.isInteger(config.perSeed)||config.perSeed<1||config.perSeed>100||old.length+config.seeds.length*config.perSeed>MAX_SAMPLES)throw new Error('Invalid/overlapping corrective curriculum.');
 const preserved=new Map(original.samples.map(s=>[s.id,s]));if(!gold.samples.every(s=>JSON.stringify(s)===JSON.stringify(preserved.get(s.id))))throw new Error('Original demonstrations missing/changed before collection.');
 if(config.teacherProfile){const teacher=read(config.teacherProfile);if(JSON.stringify(teacher.search)!==JSON.stringify(config.search)||JSON.stringify(teacher.style)!==JSON.stringify(config.style)||!Object.entries(teacher.sourceHashes).every(([p,h])=>hash(p)===h))throw new Error('Frozen teacher profile/source changed.');}
 const {resume,...protocol}=config,files=program.getSourceFiles().map(s=>resolve(s.fileName)).filter(f=>f.startsWith(resolve('src/games/block-duel')+sep)&&f.endsWith('.ts')&&!f.endsWith('.d.ts'));
 const provenance={protocol,datasetSha256:hash(config.dataset),originalDatasetSha256:hash(config.originalDataset),studentSha256:hash(config.model),teacherProfileSha256:config.teacherProfile ? hash(config.teacherProfile) : null,sourceHashes:Object.fromEntries(files.sort().map(f=>[f,hash(f)])),scriptSha256:hash('scripts/block-policy-correct.mjs'),labelsFromOfflineTeacher:true,teacherChecksEveryDecision:true,studentInferenceStandalone:true};
 const chunks=new Map(),validate=row=>{
  if(row.error)throw new Error(row.error);const m=row.metrics;
  if(!m||!config.seeds.includes(m.seed)||!Number.isInteger(m.pieces)||m.pieces<1||m.pieces>config.maxPieces||!['playing','lost'].includes(m.status)||m.checkedEveryDecision!==true||!Array.isArray(row.samples)||row.samples.length>config.perSeed||row.samples.some(s=>s.seed!==m.seed||s.step>=m.pieces||s.source!=='search'||s.search?.runId!==config.id||s.search.studentId!==student.id))throw new Error('Invalid corrective seed chunk.');
  parseDataset({kind:'block-duel-dataset',version:LAB_VERSION,samples:row.samples});return row;
 };
 if(existsSync(out)){
  if(!resume||JSON.stringify(read(join(out,'provenance.json')))!==JSON.stringify(provenance))throw new Error('Use fresh output or explicitly resume identical input/source/protocol.');
  for(const name of readdirSync(join(out,'chunks')).filter(n=>n.endsWith('.json'))){const row=validate(read(join(out,'chunks',name)));if(chunks.has(row.metrics.seed))throw new Error('Duplicate seed chunk');chunks.set(row.metrics.seed,row);}
 }else{mkdirSync(join(out,'chunks'),{recursive:true});save(join(out,'provenance.json'),provenance);for(const file of files){const target=join(out,'source',relative(resolve('src'),file));mkdirSync(dirname(target),{recursive:true});copyFileSync(file,target);}copyFileSync('scripts/block-policy-correct.mjs',join(out,'source','block-policy-correct.mjs'));}
 const queue=config.seeds.filter(s=>!chunks.has(s)),workers=Array.from({length:config.workers},()=>new Worker(new URL(import.meta.url),{workerData:{config,student}}));
 const progress=status=>save(join(out,'progress.json'),{status,completedSeeds:[...chunks.keys()].sort((a,b)=>a-b),created:[...chunks.values()].reduce((n,r)=>n+r.samples.length,0),targetMaximum:config.seeds.length*config.perSeed});progress('running');
 try{await Promise.all(workers.map(w=>new Promise((done,reject)=>{const next=()=>{const seed=queue.shift();if(seed===undefined)done();else w.postMessage(seed);};w.on('error',reject);w.on('message',value=>{try{const row=validate(value);if(chunks.has(row.metrics.seed))throw new Error('Duplicate completed seed');save(join(out,'chunks',row.metrics.seed+'.json'),row);chunks.set(row.metrics.seed,row);progress('running');console.log(JSON.stringify({completed:chunks.size,total:config.seeds.length,...row.metrics,labels:row.samples.length}));next();}catch(e){reject(e);}});next();})));}finally{await Promise.all(workers.map(w=>w.terminate()));}
 if(hash(config.dataset)!==provenance.datasetSha256||hash(config.originalDataset)!==provenance.originalDatasetSha256)throw new Error('Input data changed during collection.');
 const added=[...chunks.values()].sort((a,b)=>a.metrics.seed-b.metrics.seed).flatMap(r=>r.samples),combined={kind:'block-duel-dataset',version:LAB_VERSION,samples:[...original.samples,...added]};parseDataset(combined);
 save(join(out,'new-search-labels.json'),{kind:'block-duel-dataset',version:LAB_VERSION,samples:added});save(join(out,'training-dataset.json'),combined);save(join(out,'completed.json'),{status:'completed',datasetSha256:hash(join(out,'training-dataset.json')),newLabelsSha256:hash(join(out,'new-search-labels.json')),originalRowsUnchanged:gold.samples.length,prefixRowsUnchanged:original.samples.length,added:added.length,total:combined.samples.length,lateSamples:added.filter(s=>s.step>=200).length,seedMetrics:[...chunks.values()].sort((a,b)=>a.metrics.seed-b.metrics.seed).map(r=>r.metrics)});progress('completed');
}
