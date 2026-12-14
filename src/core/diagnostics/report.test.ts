import { afterEach, describe, expect, it, vi } from "vitest";
import { parseReport } from "./report";
import { Monitor } from "./monitor";
import { ReportInbox, reports } from "../../../cloudflare/reports";

const raw={game:"caro",mode:"local-2",issue:"freeze",auto:false,note:"private text",
  diagnosticId:"1234567890abcdef12345678",seat:0,stats:{fps:30,token:"secret"},room:"0000"};
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});

it("removes private fields, including descriptions from automatic reports",()=>{
  expect(parseReport({...raw,auto:true})).toEqual({game:"caro",mode:"local-2",issue:"freeze",
    auto:true,note:"",diagnosticId:raw.diagnosticId,seat:0,stats:{fps:30}});
  for(const bad of [{issue:"constructor"},{mode:"online-5"},{note:"x".repeat(401)},{seat:-1},{game:"nonexistent"}])
    expect(parseReport({...raw,...bad})).toBeNull();
});

it("distinguishes stalled engine from delayed network and ignores idle turn-based play",()=>{
  const events:string[]=[];
  const monitor=new Monitor(issue=>events.push(issue));
  for(let i=1;i<180;i++) monitor.render(i*16);
  expect(events).toEqual([]);
  monitor.sample({tick:0,engine:0},3000);
  for(let i=1;i<=60;i++){
    monitor.sample({tick:i,engine:0},3000+i*33);
    monitor.render(3000+i*33);
  }
  expect(events).toEqual(["freeze"]);
  monitor.reset();
  monitor.sample({tick:3,engine:3},5100);
  for(let i=1;i<=120;i++) monitor.render(5100+i*16);
  expect(events).toEqual(["freeze","network"]);
});

it("detects stalled paint while the engine advances",()=>{
  const events:string[]=[];
  const monitor=new Monitor(issue=>events.push(issue));
  for(let i=1;i<=60;i++){
    monitor.sample({tick:i,engine:i,paint:0},i*33);
    monitor.render(i*33);
  }
  expect(events).toEqual(["freeze"]);
});

describe("private inbox",()=>{
  function inbox(privateRepo=true) {
    const data=new Map<string,unknown>();
    const storage={get:async <T>(key:string)=>data.get(key) as T|undefined,
      put:async (key:string,value:unknown)=>{data.set(key,value);},
      delete:async (keys:string[])=>keys.filter(k=>data.delete(k)).length,
      list:async <T>({prefix}:{prefix:string})=>new Map([...data.entries()].filter(([k])=>k.startsWith(prefix))) as Map<string,T>,
      setAlarm:vi.fn(),getAlarm:async()=>Date.now()+86400000};
    const api=vi.fn(async (url:string,init:RequestInit)=>Response.json(init.method?{number:3}:{private:privateRepo}));
    vi.stubGlobal("fetch",api);
    const handler=new ReportInbox({storage},{REPORT_GITHUB_TOKEN:"fake",BUILD_VERSION:"test"});
    const send=(body=raw)=>handler.fetch(new Request("https://example.org/api/reports",{method:"POST",body:JSON.stringify(body)}));
    return {handler,send,api,data,storage};
  }
  it("keeps notes private and purges individual records after 14 days",async()=>{
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const {handler,send,api,data,storage}=inbox();
    expect((await send()).status).toBe(202);
    expect(storage.setAlarm).toHaveBeenCalledWith(101000);
    expect(await (await send()).json()).toEqual({duplicate:true});
    await handler.alarm();
    expect(api.mock.calls[1][1].method).toBe("POST");
    expect(api.mock.calls[1][1].body).not.toContain(raw.note);
    vi.setSystemTime(100000+7*86400000);
    await send();
    await handler.alarm();
    expect(api.mock.calls[3][1].method).toBe("PATCH");
    vi.setSystemTime(100000+14*86400000);
    await handler.alarm();
    expect([...data.keys()].filter(k=>k.startsWith("event:"))).toHaveLength(1);
    vi.setSystemTime(100000+21*86400000);
    await handler.alarm();
    expect([...data.keys()].filter(k=>k.startsWith("event:"))).toHaveLength(0);
    expect(api).toHaveBeenCalledTimes(4);
  });
  it("refuses to publish if repository visibility changes",async()=>{
    const {handler,send,api}=inbox(false);
    await send();
    await handler.alarm();
    expect(api).toHaveBeenCalledTimes(1);
  });
  it("rejects anonymous reads of reports and cross-site writes",async()=>{
    const env={REPORTS:{idFromName:String,get:vi.fn()}};
    expect((await reports(new Request("https://example.org/api/reports/admin"),env)).status).toBe(403);
    expect((await reports(new Request("https://example.org/api/reports",{method:"POST"}),env)).status).toBe(403);
  });
});
