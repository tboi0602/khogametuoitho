import ts from "typescript";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";

const root=resolve(dirname(fileURLToPath(import.meta.url)),".."),output=resolve(root,".research-cache");
const program=ts.createProgram([resolve(root,"src/games/block-duel/research/cli.ts")],{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,
  strict:true,skipLibCheck:true,esModuleInterop:true,types:["node"],rootDir:resolve(root,"src"),outDir:output,noEmitOnError:true,
});
const diagnostics=ts.getPreEmitDiagnostics(program);
if(diagnostics.some(d=>d.category===ts.DiagnosticCategory.Error)) {
  process.stderr.write(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:x=>x,getCurrentDirectory:()=>root,getNewLine:()=>"\n"}));process.exit(1);
}
program.emit();mkdirSync(output,{recursive:true});writeFileSync(resolve(output,"package.json"),'{"type":"commonjs"}');
const require=createRequire(import.meta.url);
await require(resolve(output,"games/block-duel/research/cli.js")).main(process.argv.slice(2),root).catch(error=>{process.stderr.write(`${error.message}\n`);process.exitCode=1;});
