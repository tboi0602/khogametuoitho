import {readFile,writeFile,mkdir,readdir,stat} from "node:fs/promises";
import {resolve,join,dirname} from "node:path";
import {createHash} from "node:crypto";
import {cpus,totalmem} from "node:os";
import {parseConfig,type Split} from "./config";
import {runEpisode,type Replay,type Sample} from "./episode";
import {asciiBoard,executePlacement,newEpisode} from "./environment";
import {parseModel} from "./policy";
import {train,validateSamples} from "./training";

const HELP=`Block Duel AI — SOLO RESEARCH (CPU)
  npm.cmd run ai -- doctor
  npm.cmd run ai -- benchmark --config FILE --split train --policy heuristic --out NEW_DIR
  npm.cmd run ai -- benchmark --config FILE --split validation --policy random --out NEW_DIR
  npm.cmd run ai -- collect --config FILE --split train --out NEW_DIR
  npm.cmd run ai -- collect --config FILE --split validation --out NEW_DIR
  npm.cmd run ai -- train --config FILE --train FILE.jsonl --validation FILE.jsonl --out NEW_DIR
  npm.cmd run ai -- benchmark --config FILE --split validation --policy model --model FILE --out NEW_DIR
  npm.cmd run ai -- replay --file replay-SEED.json --step 10
Output directories must be new; no files are overwritten. See docs/block-duel-ai.md.`;

function argumentsOf(args:string[]) {
  const flags=new Map<string,string>();
  for(let i=0;i<args.length;i+=2) {
    if(!args[i].startsWith("--")||!args[i+1]||args[i+1].startsWith("--")||flags.has(args[i])) throw new Error("Use --flag value, without duplicates");
    flags.set(args[i],args[i+1]);
  }
  return flags;
}
async function json(file:string) {return JSON.parse(await readFile(file,"utf8"));}
async function engineHash(root:string) {
  const dir=join(root,"src/games/block-duel/logic");
  const files=(await readdir(dir)).filter(name=>name.endsWith(".ts")&&!name.endsWith(".test.ts")&&name!=="rules.ts").sort();
  const hash=createHash("sha256");
  for(const name of files) {hash.update(name);hash.update(await readFile(join(dir,name)));}
  hash.update(await readFile(join(root,"src/games/block-duel/research/environment.ts")));
  return hash.digest("hex");
}
async function dataset(file:string) {
  if((await stat(file)).size>128*1024*1024) throw new Error("Dataset exceeds 128 MB; start with a smaller experiment");
  const lines=(await readFile(file,"utf8")).split(/\r?\n/).filter(Boolean);
  if(lines.length>20000) throw new Error("Dataset exceeds 20,000 decisions");
  return lines.map(line=>JSON.parse(line) as Sample);
}
export async function main(args:string[],root:string) {
  const command=args[0];
  if(!command||command==="help"||command==="--help") {console.log(HELP);return;}
  if(command==="doctor") {console.log(JSON.stringify({node:process.version,cpu:cpus()[0]?.model,logicalCores:cpus().length,ramGB:Math.round(totalmem()/1024**3),training:"CPU, no Python/GPU required",scope:"offline solo; no online transport"},null,2));return;}
  if(!["benchmark","collect","train","replay"].includes(command)) throw new Error(HELP);
  const flags=argumentsOf(args.slice(1));
  const allowed=command==="replay" ? ["--file","--step"] : command==="train" ? ["--config","--train","--validation","--out"] : ["--config","--split","--policy","--model","--out"];
  for(const flag of flags.keys()) if(!allowed.includes(flag)) throw new Error(`Unknown option ${flag}`);
  const required=(flag:string)=>{const value=flags.get(flag);if(!value) throw new Error(`Missing ${flag}`);return value;};
  const fingerprint=await engineHash(root);
  if(command==="replay") {
    const replay=await json(resolve(required("--file"))) as Replay;
    if(replay.schema!==1||replay.engineHash!==fingerprint||!Number.isInteger(replay.seed)||!Array.isArray(replay.actions)||replay.actions.length>10000) throw new Error("Invalid replay or engine version mismatch");
    const step=Number(flags.get("--step")??replay.actions.length);
    if(!Number.isInteger(step)||step<0||step>replay.actions.length) throw new Error("Invalid replay step");
    const state=newEpisode(replay.seed);
    for(const actions of replay.actions.slice(0,step)) executePlacement(state,actions);
    if(step===replay.actions.length&&JSON.stringify({pieces:state.pieces,lines:state.lines,score:state.score,status:state.status})!==JSON.stringify(replay.final)) throw new Error("Replay final metrics do not match");
    console.log(`Seed ${replay.seed} | step ${step}/${replay.actions.length} | lines ${state.lines} | score ${state.score}\n${asciiBoard(state)}`);return;
  }
  const config= parseConfig(await json(resolve(required("--config"))));
  const output=resolve(required("--out"));
  if(command==="train") {
    const training=await dataset(resolve(required("--train"))),validation=await dataset(resolve(required("--validation")));
    validateSamples(training,"train",config.seeds.train,fingerprint,config.teacherWeights);validateSamples(validation,"validation",config.seeds.validation,fingerprint,config.teacherWeights);
    await mkdir(dirname(output),{recursive:true});
    await mkdir(output); // Fails if it exists: never clobber a previous experiment.
    const history:unknown[]=[],checkpoints:Array<{epoch:number;model:unknown}>=[];
    let bestLoss=Infinity,best:unknown=null;
    train(training,validation,config.training,(row,model)=>{
      const checkpoint={...model,engineHash:fingerprint};
      history.push(row);checkpoints.push({epoch:row.epoch,model:checkpoint});
      if(row.validationLoss<bestLoss) {bestLoss=row.validationLoss;best=checkpoint;}
      console.log(`epoch ${row.epoch}: train loss=${row.trainLoss.toFixed(4)}, validation loss=${row.validationLoss.toFixed(4)}, agreement=${(row.validationAccuracy*100).toFixed(1)}%`);
    });
    for(const {epoch,model} of checkpoints) await writeFile(join(output,`epoch-${epoch}.json`),JSON.stringify(model,null,2),{flag:"wx"});
    await writeFile(join(output,"best.json"),JSON.stringify(best,null,2),{flag:"wx"});
    await writeFile(join(output,"history.json"),JSON.stringify(history,null,2),{flag:"wx"});
    await writeFile(join(output,"manifest.json"),JSON.stringify({schema:1,engineHash:fingerprint,config,trainingDecisions:training.length,validationDecisions:validation.length,trainFile:resolve(required("--train")),validationFile:resolve(required("--validation")),algorithm:"linear softmax imitation; not reinforcement learning",selection:"lowest validation loss"},null,2),{flag:"wx"});
    console.log(`Saved checkpoints to ${output}. Evaluate best.json in solo before drawing conclusions.`);return;
  }
  const split=required("--split") as Split;
  if(!["train","validation","test"].includes(split)) throw new Error("split must be train, validation or test");
  const policy=flags.get("--policy")??"heuristic";
  if(!["heuristic","random","model"].includes(policy)) throw new Error("Unknown policy");
  if(flags.has("--model")&&policy!=="model") throw new Error("--model requires --policy model");
  if(command==="collect"&&(split==="test"||policy!=="heuristic")) throw new Error("Collect only train/validation using the heuristic teacher; never train on test seeds");
  if(command==="collect"&&config.maxPieces*config.seeds[split].length>20000) throw new Error("Collection budget exceeds 20,000 decisions; reduce seeds/maxPieces");
  const weights=policy==="random" ? "random" : policy==="model" ? parseModel(await json(resolve(required("--model"))),fingerprint).weights : config.teacherWeights;
  await mkdir(dirname(output),{recursive:true});
  await mkdir(output);
  const rows:ReturnType<typeof runEpisode>["metrics"][]=[],samples:Sample[]=[];
  for(const seed of config.seeds[split]) {
    const {replay,metrics}=runEpisode(seed,config.maxPieces,weights,fingerprint,split,command==="collect" ? sample=>samples.push(sample) : undefined);
    rows.push(metrics);await writeFile(join(output,`replay-${seed}.json`),JSON.stringify(replay),{flag:"wx"});
    console.log(`seed ${seed}: ${metrics.lines} lines / ${metrics.pieces} pieces (${metrics.capped ? "budget reached" : "top-out"})`);
  }
  if(command==="collect") await writeFile(join(output,"decisions.jsonl"),samples.map(sample=>JSON.stringify(sample)).join("\n")+"\n",{flag:"wx"});
  const sorted=rows.map(row=>row.lines).sort((a,b)=>a-b);
  const summary={episodes:rows.length,meanLines:rows.reduce((sum,row)=>sum+row.lines,0)/rows.length,medianLines:(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.ceil((sorted.length-1)/2)])/2,minLines:sorted[0],maxLines:sorted.at(-1),meanPieces:rows.reduce((sum,row)=>sum+row.pieces,0)/rows.length,cappedEpisodes:rows.filter(row=>row.capped).length};
  await writeFile(join(output,"metrics.json"),JSON.stringify({schema:1,engineHash:fingerprint,policy,split,config,summary,episodes:rows},null,2),{flag:"wx"});
  console.log(JSON.stringify(summary,null,2));console.log(`Saved to ${output}`);
}
