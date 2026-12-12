import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,renameSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
const cache=resolve('.research-cache/teacher-values'),require=createRequire(import.meta.url);
const save=(file,value)=>{writeFileSync(file+'.tmp',JSON.stringify(value));renameSync(file+'.tmp',file);};
if(!isMainThread){
 const {teacherRootValues}=require(join(cache,'games/block-duel/research/teacher-root-values.js'));
 parentPort.on('message',({index,sample,totalDepth})=>{try{const values=teacherRootValues(sample,totalDepth);parentPort.postMessage({index,id:sample.id,candidateIds:sample.candidates.map(c=>c.id),values,teacherChoice:values.indexOf(Math.max(...values)),originalChoice:sample.chosen});}catch(e){parentPort.postMessage({index,error:String(e)});}});
}else{
 const {default:ts}=await import('typescript'),c=JSON.parse(readFileSync(process.argv[2],'utf8')),out=resolve(c.output),hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
 if(c.totalDepth!==undefined&&![3,4].includes(c.totalDepth))throw new Error("Teacher depth must be 3 or 4.");
 if(!Number.isInteger(c.workers??8)||(c.workers??8)<1||(c.workers??8)>8||(c.limit!==undefined&&(!Number.isInteger(c.limit)||c.limit<1||c.limit>5000)))throw new Error('Invalid teacher-value worker/budget configuration.');
 const program=ts.createProgram([resolve('src/games/block-duel/research/teacher-root-values.ts')],{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,strict:true,skipLibCheck:true,types:['node'],rootDir:resolve('src'),outDir:cache,noEmitOnError:true});
 const diagnostics=ts.getPreEmitDiagnostics(program);if(diagnostics.some(d=>d.category===1))throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:x=>x,getCurrentDirectory:()=>process.cwd(),getNewLine:()=>"\n"}));program.emit();mkdirSync(cache,{recursive:true});writeFileSync(join(cache,'package.json'),JSON.stringify({type:'commonjs'}));
 const {observationForSample}=require(join(cache,'games/block-duel/research/placement-observation.js')),dataset=JSON.parse(readFileSync(c.dataset,'utf8'));
 if(dataset.kind!=='block-duel-dataset'||dataset.version!=='block-duel-placement-v1'||!Array.isArray(dataset.samples)||dataset.samples.length>5000)throw new Error('Invalid input dataset.');
 const eligible=dataset.samples.filter(s=>observationForSample(s)&&Array.isArray(s.candidates)&&s.candidates.length>0&&s.candidates.every(p=>p.features?.length===10)).slice(0,c.limit??5000);
 if(!eligible.length||new Set(eligible.map(s=>s.id)).size!==eligible.length)throw new Error('No unique eligible public observations.');
 const teacherFiles=[...readdirSync('src/games/block-duel/logic').filter(n=>n.endsWith('.ts')&&!n.endsWith('.test.ts')).map(n=>'src/games/block-duel/logic/'+n),...['environment','placement-state','placement-observation','policy','public-after-context','public-after-state','right-well-search','teacher-root-values'].map(n=>'src/games/block-duel/research/'+n+'.ts')],sourceHashes=Object.fromEntries(teacherFiles.map(f=>[f,hash(f)]));
 const provenance={dataset:c.dataset,datasetSha256:hash(c.dataset),sourceHashes,total:eligible.length,limit:c.limit??null,teacher:{completeRoots:true,totalDepth:c.totalDepth??3,continuationDepth:(c.totalDepth??3)-1,width:8,originalPreview:5,unseenTail:'constant padding; never played within the horizon'},labelsUnchanged:true};
 const rows=new Map();
 if(existsSync(out)){
  if(!c.resume)throw new Error('Use a fresh output directory or explicitly resume matching chunks.');
  const old=JSON.parse(readFileSync(join(out,'provenance.json'),'utf8'));if(JSON.stringify(old)!==JSON.stringify(provenance))throw new Error('Resume teacher sources/input/protocol changed.');
  for(const name of readdirSync(join(out,'chunks')).filter(n=>n.endsWith('.json'))){const r=JSON.parse(readFileSync(join(out,'chunks',name),'utf8')),s=eligible[r.index];if(!s||r.id!==s.id||JSON.stringify(r.candidateIds)!==JSON.stringify(s.candidates.map(c=>c.id))||r.values.length!==s.candidates.length||!r.values.every(Number.isFinite)||rows.has(r.index))throw new Error('Invalid teacher-value chunk.');rows.set(r.index,r);}
 }else{mkdirSync(join(out,'chunks'),{recursive:true});save(join(out,'provenance.json'),provenance);}
 const jobs=eligible.map((sample,index)=>({sample,index,totalDepth:c.totalDepth??3})).filter(j=>!rows.has(j.index)),workers=Array.from({length:c.workers??8},()=>new Worker(new URL(import.meta.url),{workerData:null}));
 const progress=status=>save(join(out,'progress.json'),{status,completed:rows.size,total:eligible.length,labelsUnchanged:true});progress('running');
 try{await Promise.all(workers.map(w=>new Promise((done,reject)=>{const next=()=>{const j=jobs.shift();if(j)w.postMessage(j);else done();};w.on('error',reject);w.on('message',r=>{try{if(r.error)throw new Error(r.error);const s=eligible[r.index];if(!s||r.id!==s.id||r.values.length!==s.candidates.length||!r.values.every(Number.isFinite))throw new Error('Invalid teacher scores');save(join(out,'chunks',String(r.index).padStart(5,'0')+'.json'),r);rows.set(r.index,r);if(rows.size%10===0){progress('running');console.log(JSON.stringify({completed:rows.size,total:eligible.length}));}next();}catch(e){reject(e);}});next();})));}finally{await Promise.all(workers.map(w=>w.terminate()));}
 if(hash(c.dataset)!==provenance.datasetSha256)throw new Error('Input dataset changed during teacher computation.');
 const ordered=[...rows.values()].sort((a,b)=>a.index-b.index);save(join(out,'values.json'),{kind:'block-duel-teacher-values',version:1,...provenance,rows:ordered});progress('completed');console.log(JSON.stringify({status:'completed',examples:rows.size,output:out}));
}
