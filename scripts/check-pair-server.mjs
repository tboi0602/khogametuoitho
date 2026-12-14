import { randomBytes,randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const wsDir=readdirSync("node_modules/.pnpm").find(n=>n.startsWith("ws@8."));
const WS=createRequire(import.meta.url)("../node_modules/.pnpm/"+wsDir+"/node_modules/ws");
const origin=process.argv[2]??"http://127.0.0.1:8796";
const players=["alpha","beta"].map((id,seat)=>({id,name:id,seat}));
async function wait(test,label,ms=12000) {
  const start=Date.now();
  while(!test()){
    if(Date.now()-start>ms) throw Error("Timeout: "+label);
    await sleep(40);
  }
}
async function run(game,lost){
  const url=origin.replace("http","ws")+"/api/pair/"+game+"/"+randomBytes(32).toString("hex")+"/";
  const keys=[randomUUID(),randomUUID()], sockets=[],views=[],status=[],results=[],acks=[],seq=[0,0];
  function open(i,resume=false,key=keys[i]){
    const socket=new WS(url+i+(resume?"?resume=1":""),{origin});
    socket.on("open",()=>socket.send(JSON.stringify(["hello",key,0,players])));
    socket.on("message",raw=>{
      const [kind,arg]=JSON.parse(String(raw));
      if(kind==="ping") socket.send(JSON.stringify(["pong",arg]));
      if(kind==="snapshot"){views[i]=arg.view;acks[i]=arg.ack;}
      if(kind==="status")status[i]=arg;
      if(kind==="end")results[i]=arg;
    });
    return socket;
  }
  function act(i,type,extra={}){
    const {round,series}=views[i];
    sockets[i].send(JSON.stringify(["action",++seq[i],round,{type,round,series,...extra}]));
  }
  sockets.push(open(0),open(1));
  await wait(()=>views[0]&&views[1],"paired",20000);
  const intruder=open(1,true,randomUUID());
  assert.equal(await new Promise(resolve=>intruder.once("close",resolve)),4003);
  if(game==="block-duel"){
    for(const i of [0,1])act(i,"ready");
    await wait(()=>views.every(v=>v.phase==="playing"),"countdown");
    for(const i of [0,1]) act(i,"input",{seq:1,input:"drop"});
    await wait(()=>views.every(v=>v.own.pieces===1),"both inputs");
  }else{
    act(1,"place",{x:4,y:9});
    await wait(()=>acks[1]===1,"reject wrong seat");
    assert.equal(views[0].moveCount,0);
    act(0,"place",{x:0,y:0});
    await wait(()=>views.every(v=>v.moveCount===1),"legal move");
  }
  if(lost==="cancel"){
    sockets.forEach(s=>s.close());
    await sleep(21500);
    for(const i of [0,1])sockets[i]=open(i,true);
  }else{
    const peer=1-lost;
    sockets[lost].close();
    await wait(()=>status[peer]?.[lost]>0,"paused");
    const before=JSON.stringify(views[peer]);
    await sleep(4000);
    assert.equal(JSON.stringify(views[peer]),before);
    sockets[lost]=open(lost,true);
    await wait(()=>status[peer]?.[lost]===null,"resumed");
    if(game==="caro"){
      act(1,"place",{x:0,y:1});
      await wait(()=>views.every(v=>v.moveCount===2),"continued");
      assert.deepEqual(views[0],views[1]);
    }else await wait(()=>views.every(v=>v.clock>JSON.parse(before).clock+.4),"continued");
    sockets[lost].close();
    await wait(()=>status[peer]?.[lost]>0,"second pause");
    assert.ok(status[peer][lost]<17000);
    await wait(()=>results[peer]!==undefined,"forfeit",19000);
    sockets[lost]=open(lost,true);
  }
  await wait(()=>results[0]!==undefined&&results[1]!==undefined,"both results");
  assert.deepEqual(results,[lost,lost]);
  console.log("PASS",game,lost);
  sockets.forEach(s=>s.close());
}
await Promise.all(["caro","block-duel"].flatMap(game=>[0,1,"cancel"].map(lost=>run(game,lost))));
