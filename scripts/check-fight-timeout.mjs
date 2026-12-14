import { randomBytes,randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const wsDir=readdirSync("node_modules/.pnpm").find(n=>n.startsWith("ws@8."));
const WS=createRequire(import.meta.url)("../node_modules/.pnpm/"+wsDir+"/node_modules/ws");
const origin=process.argv[2]??"http://127.0.0.1:8796";
async function test(lost){
 const url=origin.replace("http","ws")+"/api/fight/"+randomBytes(32).toString("hex")+"/";
 const tokens=[randomUUID(),randomUUID()];
 const seq=[0,0],results=[],paired=[],received=[];
 function open(i,resume=false,key=tokens[i]){
  const socket=new WS(url+i+(resume?"?resume=1":""),{origin});
  socket.on("close",code=>{if(resume) console.log("closed",lost,i,code);});
  socket.on("open",()=>socket.send(JSON.stringify(["hello",key,seq[i]])));
  socket.on("message",raw=>{
   const [kind,arg,data]=JSON.parse(String(raw));
   if(kind==="ping") socket.send(JSON.stringify(["pong",arg]));
   if(kind==="event"){
    assert.equal(arg,++seq[i]);
    if(data[0]==="paired")paired[i]=true;
   }
   if(kind==="end"){results[i]=arg;received[i]??=Date.now();}
  });
  return socket;
 }
 const sockets=[open(0),open(1)];
 for(let i=0;i<100&&!(paired[0]&&paired[1]);i++)await sleep(100);
 assert.ok(paired[0]&&paired[1]);
 const bad=open(0,true,randomUUID());
 const rejected=await new Promise(resolve=>bad.once("close",resolve));
 assert.equal(rejected,4003);
 const start=Date.now();
 if(lost==="cancel")sockets.forEach(s=>s.close());
 else {
   sockets[lost].close();
   await sleep(4300);
   sockets[lost]=open(lost,true);
   await sleep(2000);
   assert.equal(sockets[lost].readyState,1);
   sockets[lost].close();
 }
 await sleep(23500-(Date.now()-start));
 if(lost!=="cancel"){
   const other=1-lost;
   assert.equal(results[other],lost,"No correct result for remaining seat "+other+" (socket state "+sockets[other].readyState+")");
   // Two interruptions with ~2 s of connected play in between. A fresh
   // 20 s allowance on the second disconnect would end after 26 s.
   const elapsed=received[other]-start;
   console.log("forfeit",lost,elapsed,"ms");
   assert.ok(elapsed>=19000 && elapsed<=23500);
 }
 const late=lost==="cancel"?[open(0,true),open(1,true)]:[open(lost,true)];
 for(let i=0;i<80 && (results[0]===undefined||results[1]===undefined);i++)await sleep(100);
 late.forEach(s=>s.close());
 assert.deepEqual(results,[lost,lost]);
 console.log("PASS",lost,results);
}
await Promise.all([0,1,"cancel"].map(test));
