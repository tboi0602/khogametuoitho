import { execFileSync } from "node:child_process";
import { cpSync,rmSync } from "node:fs";
import { join, resolve } from "node:path";
const groups=process.argv.includes("--groups");
const windows=process.platform==="win32";
execFileSync(windows?"cmd.exe":"npm",windows?["/d","/c","npm.cmd","run","build"]:["run","build"],{
  stdio:"inherit",
  env:{...process.env,NEXT_PUBLIC_PAIR_SERVER:"1",NEXT_PUBLIC_GROUP_SERVER:groups?"1":"0"}
});
const staging=join(".wrangler",groups?"phase4-assets":"phase3-assets");
rmSync(staging,{recursive:true,force:true});
cpSync("out",staging,{recursive:true,filter:path=>resolve(path)!==resolve("out","games","bleach-vs-naruto","player")});
