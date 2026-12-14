// Isolated rehearsal only. The production release registry stays untouched.
import worker, { type WorkerEnv } from "./worker";
import { upgradeFight } from "./fight-room";
export { FightRoom, ReportInbox } from "./worker";

type PreviewEnv = WorkerEnv & { HUB: { fetch(request:Request):Promise<Response> } };
const preview = {
  async fetch(request:Request,env:PreviewEnv){
    const path=new URL(request.url).pathname;
    if(path==="/api/releases") return Response.json({"bleach-vs-naruto":["online-2"]},
      {headers:{"Cache-Control":"no-store"}});
    if(path.startsWith("/api/fight/")) return upgradeFight(request,env.FIGHT_ROOMS);
    if(path==="/api/ice-servers/" || path==="/api/ice-servers"){
      if(request.method!=="GET") return new Response(null,{status:405});
      return env.HUB.fetch(new Request("https://khogametuoitho.vinh-vo28022005.workers.dev/api/ice-servers/"));
    }
    return worker.fetch(request,env);
  }
};

export default preview;
