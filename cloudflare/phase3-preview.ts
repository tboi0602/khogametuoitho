import worker, { type WorkerEnv } from "./worker";
import { upgradePair } from "./pair-room";
import type { FightNamespace } from "./fight-room";
export { PairRoom } from "./pair-room";
export { ReportInbox } from "./reports";

type Service = {fetch(request:Request):Promise<Response>};
type Env = WorkerEnv & { GROUP_TEST?:string; HUB:Service; NARUTO:Service; PAIRS:FightNamespace };
const modes={
  caro:["local-2","online-2"],
  "tank-maze":["local-2","local-3"],
  "bleach-vs-naruto":["local-2"]
};
const online=["online-2","online-3","online-4"];
const groupModes={
  ...modes,
  "tien-len":online,
  "tank-maze":[...modes["tank-maze"],...online],
  "mist-herd":["local-1",...online],
  "ve-doan-tu":online,
  "tron-trong-tranh":["local-1",...online],
};
const preview={
  async fetch(request:Request,env:Env){
    const path=new URL(request.url).pathname;
    if(path==="/api/releases") return Response.json(env.GROUP_TEST==="1"?groupModes:modes,{headers:{"Cache-Control":"no-store"}});
    if(path.startsWith("/api/pair/")) return upgradePair(request,env.PAIRS,env.GROUP_TEST==="1");
    if(path.startsWith("/api/fight/")) return new Response(null,{status:403});
    if(path==="/api/ice-servers/" || path==="/api/ice-servers"){
      if(request.method!=="GET") return new Response(null,{status:405});
      return env.HUB.fetch(new Request("https://khogametuoitho.vinh-vo28022005.workers.dev/api/ice-servers/"));
    }
    if(path.startsWith("/games/bleach-vs-naruto/player/")){
      if(request.method!=="GET" && request.method!=="HEAD") return new Response(null,{status:405});
      return env.NARUTO.fetch(new Request("https://khogametuoitho-naruto-test.vinh-vo28022005.workers.dev"+path,
        {method:request.method,redirect:"manual"}));
    }
    return worker.fetch(request,env);
  }
};
export default preview;
