import type { FightNamespace } from "./fight-room";
import { parseReport, symptoms, type Report } from "../src/core/diagnostics/report";

export type ReportsEnv = {
  REPORTS?: FightNamespace;
  REPORT_GITHUB_TOKEN?: string;
  RELEASE_ADMIN_TOKEN?: string;
  BUILD_VERSION?: string;
};
const repo = "https://api.github.com/repos/VQ-Vinh/khogametuoitho-issues";
const lifetime = 14 * 86400000;
interface Store {
  get<T>(key:string):Promise<T|undefined>;
  put(key:string,value:unknown):Promise<void>;
  delete(keys:string[]):Promise<number>;
  list<T>(options:{prefix:string;limit:number}):Promise<Map<string,T>>;
  setAlarm(at:number):Promise<void>;
  getAlarm():Promise<number|null>;
}
const json = (body:unknown,status=200) => Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
type Saved = Report & { at:number; version:string; group:string };

export async function reports(req:Request,env:ReportsEnv) {
  const url = new URL(req.url);
  if (!env.REPORTS) return json({},503);
  const admin = url.pathname === "/api/reports/admin";
  if (admin) {
    if (req.method !== "GET" || !env.RELEASE_ADMIN_TOKEN ||
        req.headers.get("Authorization") !== "Bearer "+env.RELEASE_ADMIN_TOKEN) return json({},403);
  } else {
    if (req.method !== "POST" || req.headers.get("Origin") !== url.origin ||
        !req.headers.get("Content-Type")?.startsWith("application/json")) return json({},403);
    if (Number(req.headers.get("Content-Length") ?? Infinity)>4096) return json({},413);
  }
  return env.REPORTS.get(env.REPORTS.idFromName("inbox")).fetch(req);
}

export class ReportInbox {
  constructor(private state:{storage:Store}, private env:ReportsEnv) {}
  async fetch(req:Request) {
    const db=this.state.storage;
    const now=Date.now();
    if (req.method==="GET") {
      const rows=await db.list<Saved>({prefix:"event:",limit:500});
      return json([...rows.values()].filter(row=>row.at+lifetime>now));
    }
    const data=parseReport(await req.json().catch(()=>null));
    if (!data) return json({},400);
    const key="event:"+now+":"+crypto.randomUUID();
    const version=this.env.BUILD_VERSION ?? "local";
    const group=[version,data.game,data.mode,data.issue].join("/");
    const recent=await db.list<Saved>({prefix:"event:",limit:500});
    if (recent.size>=500 || [...recent.values()].filter(row=>now-row.at<60000).length>=30)
      return json({},429);
    if ([...recent.values()].some(row=>row.diagnosticId===data.diagnosticId && row.seat===data.seat &&
        row.group===group && row.auto===data.auto && now-row.at<30000)) return json({duplicate:true},202);
    const alarm = await db.getAlarm();
    if (!alarm || alarm > now+1000) await db.setAlarm(now+1000);
    await db.put(key,{...data,version,group,at:now});
    return json({accepted:true},202);
  }

  // Only aggregate fields from the allowlist enter GitHub, never player text or diagnostics.
  private async deliver(row:Saved, count:number, issue?:number) {
    const headers={ Authorization:"Bearer "+this.env.REPORT_GITHUB_TOKEN, "User-Agent":"kgt-reports",
      "Content-Type":"application/json",Accept:"application/vnd.github+json" };
    const metadata=await fetch(repo,{headers,redirect:"error"});
    if (!metadata.ok || (await metadata.json()).private!==true) throw Error("Private repository required");
    const title="["+count+"] ["+row.game+" · "+row.mode+"] "+symptoms[row.issue]+" ("+row.version+")";
    const body="Số báo cáo tích lũy của phiên bản nằm trong tiêu đề."+
      "\n\nDữ liệu chi tiết được giữ riêng trong 14 ngày. Kiểm tra cả hai phía trước khi quyết định khóa chế độ.";
    const response=await fetch(repo+"/issues"+(issue ? "/"+issue : ""),{
      method:issue?"PATCH":"POST",headers,redirect:"error",
      body:JSON.stringify(issue ? {title} : {title,body})
    });
    if (!response.ok) throw Error("GitHub unavailable");
    return (await response.json()).number as number;
  }

  async alarm() {
    const db=this.state.storage, now=Date.now();
    const rows=await db.list<Saved & {sent?:boolean}>({prefix:"event:",limit:500});
    const expired:string[]=[];
    const pending=new Map<string,string[]>();
    let next=Infinity;
    for(const [key,row] of rows) {
      if (row.at+lifetime<=now) {expired.push(key);continue;}
      next=Math.min(next,row.at+lifetime);
      if(!row.sent) {
        const keys=pending.get(row.group) ?? [];
        keys.push(key);
        pending.set(row.group,keys);
      }
    }
    while(expired.length) await db.delete(expired.splice(0,128));
    if (pending.size) next=Math.min(next,now+(this.env.REPORT_GITHUB_TOKEN ? 60000 : 3600000));
    if (Number.isFinite(next)) await db.setAlarm(next);
    if (!this.env.REPORT_GITHUB_TOKEN) return;
    for(const [group,keys] of [...pending].slice(0,5)) {
      const index="issue:"+group;
      const previous=await db.get<{count:number;number:number}>(index);
      const count=(previous?.count ?? 0)+keys.length;
      try {
        const number=await this.deliver(rows.get(keys[0])!,count,previous?.number);
        await db.put(index,{number,count});
        for(const key of keys) await db.put(key,{...rows.get(key),sent:true});
      } catch { /* Retry at next alarm. Never forward reports elsewhere. */ }
    }
  }
}
