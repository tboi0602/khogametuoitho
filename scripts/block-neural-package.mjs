// Freeze a supervised checkpoint after complete long validation, before test.
import ts from 'typescript';
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,copyFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';

const read=p=>JSON.parse(readFileSync(p,'utf8'));
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const config=read(process.argv[2]),out=resolve(config.output),cache=resolve('.research-cache/neural-package');
if(existsSync(out))throw new Error('Use a fresh package directory.');
const program=ts.createProgram(['lab-data','neural-training','training'].map(n=>resolve(`src/games/block-duel/research/${n}.ts`)),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,strict:true,skipLibCheck:true,types:['node'],rootDir:resolve('src'),outDir:cache,noEmitOnError:true});
const diagnostics=ts.getPreEmitDiagnostics(program);
if(diagnostics.some(d=>d.category===1))throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:x=>x,getCurrentDirectory:()=>process.cwd(),getNewLine:()=>"\n"}));
program.emit();mkdirSync(cache,{recursive:true});writeFileSync(join(cache,'package.json'),'{"type":"commonjs"}');
const require=createRequire(import.meta.url),load=n=>require(join(cache,`games/block-duel/research/${n}.js`));
const {parseDataset,parseLabModel,canonicalDatasetId,validSeed}=load('lab-data');
const {prepareNeuralData,evaluateNeural}=load('neural-training'),{evaluate}=load('training');
const model=parseLabModel(read(config.model)),baseline=parseLabModel(read(config.baseline)),samples=parseDataset(read(config.dataset));
let warmStart;
let refinementProof;
if(model.refinement){
 if(!config.refinementRun)throw new Error('Include the completed rollout-optimization run for a refined checkpoint.');
 for(const file of ['parent.json','completed.json','config.json','neural.json','progress.json','source-hashes.json'])if(!existsSync(join(config.refinementRun,file)))throw new Error('Incomplete refinement provenance: missing '+file);
 const run=resolve(config.refinementRun),parent=parseLabModel(read(join(run,'parent.json'))),completed=read(join(run,'completed.json')),runConfig=read(join(run,'config.json')),recorded=parseLabModel(read(join(run,'neural.json'))),progress=read(join(run,'progress.json')),sourceHashes=read(join(run,'source-hashes.json'));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(completed.status!=='completed'||completed.best!==model.id||!same(recorded,model)||parent.id!==model.refinement.baseId||!same(model.refinement.options,runConfig.options)||model.refinement.generation>progress.state.generation||parent.model.kind!=='neural-placement'||model.model.kind!=='neural-placement'||parent.model.input!==model.model.input||parent.model.residualLimit!==model.model.residualLimit||!same(parent.model.weights,model.model.weights)||parent.dataSeeds.some(s=>!model.dataSeeds.includes(s))||[...runConfig.options.seeds,...runConfig.options.validationSeeds].some(s=>!model.dataSeeds.includes(s)))throw new Error('Refinement selection, parent or training history differs from the completed run.');
 const metricsPath=runConfig.metricsDataset??runConfig.dataset;
 if(sourceHashes[resolve(runConfig.model)]!==hash(runConfig.model)||!same(parent,parseLabModel(read(runConfig.model)))||sourceHashes[resolve(metricsPath)]!==hash(metricsPath)||!same(parseDataset(read(metricsPath)),samples))throw new Error('Refinement source data or parent hash changed.');
 const {refinementAxes}=load('policy-refinement'),allowed=new Set([...refinementAxes(model.refinement.options.geometryAxes).map(a=>a.index),125]);
 if(parent.model.baseWeights.some((v,i)=>!allowed.has(i)&&v!==model.model.baseWeights[i]))throw new Error('Refinement changed an unoptimized coefficient.');
 if(model.refinement.generation>0&&!progress.history[model.refinement.generation-1]?.validation.some(v=>Math.abs(v.fitness-model.refinement.fitness)<1e-7&&Math.abs(v.personalLoss-model.refinement.personalLoss)<1e-8))throw new Error('Selected refinement metrics are missing from the optimization history.');
 refinementProof={run:config.refinementRun,parentId:parent.id,parentSha256:hash(join(run,'parent.json')),configSha256:hash(join(run,'config.json')),historySha256:hash(join(run,'progress.json')),completionSha256:hash(join(run,'completed.json')),learnedBodyUnchanged:true,baseCoefficientsOptimizedOnly:true,method:model.refinement.method??'cem'};
}else if(config.refinementRun)throw new Error('This checkpoint did not use rollout refinement.');
if(model.training?.warmStartId){
 if(!config.initialModel||!config.initialModelProvenance)throw new Error('Include the exact warm-start parent and training provenance.');
 const parent=parseLabModel(read(config.initialModel)),provenance=read(config.initialModelProvenance);
 if(parent.id!==model.training.warmStartId||provenance.id!==parent.id||provenance.sha256!==hash(config.initialModel)||parent.model.kind!=='neural-placement'||model.model.kind!=='neural-placement'||parent.model.input!==model.model.input||parent.model.residualLimit!==model.model.residualLimit||JSON.stringify(parent.model.baseWeights)!==JSON.stringify(model.model.baseWeights)||parent.dataSeeds.some(s=>!model.dataSeeds.includes(s)))throw new Error('Warm-start parent, frozen base or seed history differs from training evidence.');
 if(baseline.training?.warmStartId)throw new Error('The freshly fitted linear baseline cannot claim warm-start training.');
 warmStart={id:parent.id,sha256:hash(config.initialModel),provenanceSha256:hash(config.initialModelProvenance),optimizer:provenance.optimizer,baselineHistory:'Fresh linear baseline on the current dataset; Neural additionally retains parent training history.'};
}else if(config.initialModel||config.initialModelProvenance)throw new Error('This checkpoint did not use warm-start training.');
const audit=read(config.baselineRuntimeAudit);
if(!audit.allRuntimeDependenciesUnchanged||!audit.dependencies?.length||audit.dependencies.some(d=>hash(d.path)!==d.sha256||d.sha256!==d.baselineSha256))throw new Error('Blinded baseline runtime changed; re-establish an equivalent baseline before packaging.');
const version=model.training?.neuralVersion;
if(model.model.kind!=='neural-placement'||![4,5,6].includes(version)||baseline.model.kind!=='linear-placement'||baseline.id!==model.baselineId)throw new Error('Use a supervised Neural v4/v5/v6 and its paired linear baseline.');
const prepared=prepareNeuralData(samples,version).prepared,used=prepared.map(p=>p.sample),identity=canonicalDatasetId(used);
for(const candidate of [model,baseline]){
 if(candidate.datasetCanonicalId!==identity||candidate.trainCount!==used.filter(s=>s.split==='train').length||candidate.validationCount!==used.filter(s=>s.split==='validation').length)throw new Error('Dataset or pair counts changed.');
 if(candidate.training?.teacherValuesId!==model.training?.teacherValuesId)throw new Error('Paired targets differ.');
 if(candidate.training?.safetyMarginVersion!==model.training?.safetyMarginVersion)throw new Error('Paired safety objectives differ.');
 if((candidate.training?.personalWeight??1)!==(model.training?.personalWeight??1)||(candidate.training?.correctiveWeight??1)!==(model.training?.correctiveWeight??1)||(candidate.training?.safetyMarginWeight??0)!==(model.training?.safetyMarginWeight??0)||candidate.training?.distillationObjective!==model.training?.distillationObjective)throw new Error('Paired supervision weights/objectives differ.');
}
const original=parseDataset(read(config.originalDataset)),byId=new Map(samples.map(s=>[s.id,s]));
if(!original.every(s=>JSON.stringify(s)===JSON.stringify(byId.get(s.id))))throw new Error('An original demonstration was changed or omitted.');
const close=(a,b)=>Math.abs(a-b)<1e-8;
for(const [candidate,measure] of [[model,split=>evaluateNeural(prepared.filter(p=>p.sample.split===split),model.model)],[baseline,split=>evaluate(used.filter(s=>s.split===split),baseline.model.weights)]]){
 const train=measure('train'),validation=measure('validation');
 if(!close(train.loss,candidate.metrics.trainLoss)||!close(validation.loss,candidate.metrics.validationLoss)||!close(validation.accuracy,candidate.metrics.validationAccuracy))throw new Error('Stored hard-label diagnostics do not match the frozen weights/data.');
}
if(!Array.isArray(config.validationReports)||!config.validationReports.length||!config.validationReports.includes(config.selectionReport))throw new Error('Provide complete development reports including the selection report.');
const reports=config.validationReports.map(path=>({path,...read(path)})),seenSeeds=new Set([...model.dataSeeds,...baseline.dataSeeds,...(config.developmentSeeds??[])]);
for(const r of reports){
 if(r.status!=='completed'||!Array.isArray(r.configuration.seeds)||new Set(r.configuration.seeds).size!==r.configuration.seeds.length||!r.configuration.seeds.every(validSeed))throw new Error('Development validation must be complete with unique seeds.');
 for(const seed of r.configuration.seeds)seenSeeds.add(seed);
 const modes=r.configuration.modes;
 if(r.rows.length!==modes.length*r.configuration.seeds.length)throw new Error('Missing development outcomes.');
 for(const mode of modes){const rows=r.rows.filter(row=>row.label===mode.label);if(rows.length!==r.configuration.seeds.length||new Set(rows.map(row=>row.seed)).size!==rows.length||rows.some(row=>!r.configuration.seeds.includes(row.seed)))throw new Error('Missing/duplicate validation mode rows.');}
}
const selection=reports.find(r=>r.path===config.selectionReport),snapshot=selection.models.find(m=>m.label===config.candidateLabel),mode=selection.configuration.modes.find(m=>m.label===config.candidateLabel);
if(selection.configuration.seeds.length!==40||selection.configuration.maxPieces!==500||!snapshot||mode?.search||JSON.stringify(snapshot.checkpoint.model)!==JSON.stringify(model.model)||JSON.stringify(snapshot.checkpoint.dataSeeds)!==JSON.stringify(model.dataSeeds))throw new Error('Selection must use this exact standalone checkpoint on 40 seeds x 500 pieces.');
const rows=selection.rows.filter(r=>r.label===config.candidateLabel),pieces=rows.reduce((n,r)=>n+r.pieces,0),quads=rows.reduce((n,r)=>n+r.quads,0),well=rows.reduce((n,r)=>n+r.pieces*r.openWellRate,0)/20000;
if(rows.some(r=>!r.capped||r.pieces!==500)||pieces!==20000||well<.97)throw new Error('Checkpoint failed the predeclared survival/well qualification.');
const primary=read(config.primaryDeclaration),stress=read(config.stressDeclaration);
if(primary.maxPieces!==500||primary.seeds?.length!==40||stress.maxPieces!==2000||stress.seeds?.length!==10)throw new Error('Use the predeclared primary/stress pools.');
const testSeeds=[...primary.seeds,...stress.seeds];
if(new Set(testSeeds).size!==testSeeds.length||!testSeeds.every(validSeed)||testSeeds.some(s=>seenSeeds.has(s)))throw new Error('Primary/stress seed appeared in development.');
if(model.training?.distillationTemperature!==undefined){
 if(!config.teacherValues)throw new Error('Include the teacher cache used by this distilled checkpoint.');
 const teacher=read(config.teacherValues),numeric=[...teacher.rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(r=>[r.id,r.candidateIds,r.values]);
 if(teacher.kind!=='block-duel-teacher-values'||teacher.version!==1||teacher.datasetSha256!==hash(config.dataset)||createHash('sha256').update(JSON.stringify(numeric)).digest('hex')!==model.training?.teacherValuesId)throw new Error('Teacher score identity/input differs from the trained checkpoint.');
}else if(config.teacherValues||model.training?.teacherValuesId!==undefined)throw new Error('Hard-label training did not use a teacher-score cache.');
if(config.dataGeneration){
 const generation=read(config.dataGeneration),completed=read(config.dataGenerationCompleted);
 if(completed.status!=='completed'||completed.datasetSha256!==hash(config.dataset)||completed.total!==samples.length||generation.originalDatasetSha256!==hash(config.originalDataset))throw new Error('Data-generation evidence does not match the frozen dataset.');
 if(!config.teacherProfile||hash(config.teacherProfile)!==generation.teacherProfileSha256)throw new Error('Frozen data teacher profile differs from generation evidence.');
}
const dataSeeds=[...seenSeeds];
const frozen=parseLabModel({...model,id:config.id,name:config.name,dataSeeds,selection:{seeds:selection.configuration.seeds,maxPieces:500,pieces,quads,openWellRate:well,score:1000*well+quads/40}});
const linear=parseLabModel({...baseline,dataSeeds});
if(JSON.stringify(frozen.model)!==JSON.stringify(model.model)||JSON.stringify(linear.model)!==JSON.stringify(baseline.model))throw new Error('Packaging changed inference weights.');
const files=[...readdirSync('src/games/block-duel/logic').filter(n=>n.endsWith('.ts')&&!n.endsWith('.test.ts')).map(n=>'src/games/block-duel/logic/'+n),...readdirSync('src/games/block-duel/research').filter(n=>n.endsWith('.ts')&&!n.endsWith('.test.ts')).map(n=>'src/games/block-duel/research/'+n)];
mkdirSync(out,{recursive:true});
const save=(name,value)=>writeFileSync(join(out,name),JSON.stringify(value,null,2));
save('neural.json',frozen);save('linear.json',linear);copyFileSync(config.dataset,join(out,'training-dataset.json'));
if(warmStart){copyFileSync(config.initialModel,join(out,'initial-model.json'));copyFileSync(config.initialModelProvenance,join(out,'initial-model-provenance.json'));save('WARM_START.json',warmStart);}
if(refinementProof){for(const file of ['parent.json','config.json','progress.json','completed.json','source-hashes.json'])copyFileSync(join(config.refinementRun,file),join(out,'refinement-'+file));save('REFINEMENT.json',refinementProof);}
if(config.teacherValues)copyFileSync(config.teacherValues,join(out,'teacher-values.json'));
if(config.dataGeneration){copyFileSync(config.dataGeneration,join(out,'data-generation.json'));copyFileSync(config.dataGenerationCompleted,join(out,'data-generation-completed.json'));copyFileSync(config.teacherProfile,join(out,'data-teacher-profile.json'));}
save('FREEZE.json',{sourceCheckpoint:config.model,sourceCheckpointSha256:hash(config.model),inferenceWeightsUnchanged:true,baseline:config.baseline,baselineSha256:hash(config.baseline),baselineRuntimeAudit:{path:config.baselineRuntimeAudit,sha256:hash(config.baselineRuntimeAudit)},datasetSha256:hash(config.dataset),originalDatasetSha256:hash(config.originalDataset),originalRowsUnchanged:original.length,eligibleCount:used.length,validation:{selectionReport:config.selectionReport,candidateLabel:config.candidateLabel,seeds:selection.configuration.seeds,pieces,quads,well},developmentReports:config.validationReports.map(path=>({path,sha256:hash(path)})),sourceHashes:Object.fromEntries(files.map(f=>[f,hash(f)])),packagerSha256:hash('scripts/block-neural-package.mjs'),configSha256:hash(process.argv[2])});
const modelSha256=hash(join(out,'neural.json')),gates={completePlannedPieces:true,pairedBootstrapQuadsLowerBoundAboveZero:true,pairedBootstrapWellPerBudgetLowerBoundAboveZero:true,baselines:['search depth 3 width 8','search depth 4 width 8']};
save('HOLDOUT_PLAN.json',{seeds:primary.seeds,maxPieces:500,modelSha256,predeclaredSeedPool:config.primaryDeclaration,comparisonGates:gates});
save('STRESS_PLAN.json',{seeds:stress.seeds,maxPieces:2000,modelSha256,predeclaredSeedPool:config.stressDeclaration,requiredAfterPrimaryPass:true,comparisonGates:gates});
console.log(JSON.stringify({output:out,modelSha256,pieces,quads,well,originalRowsUnchanged:original.length,independentTestsNotRun:true}));
