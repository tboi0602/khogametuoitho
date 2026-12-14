import { randomBytes,randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const wsDir=readdirSync("node_modules/.pnpm").find(n=>n.startsWith("ws@8."));
const WS=createRequire(import.meta.url)("../node_modules/.pnpm/"+wsDir+"/node_modules/ws");
const origin=process.argv[2]??"http://127.0.0.1:8796";

async function wait(test,label,ms=12000) {
  const start=Date.now();
  while(!test()){
    if(Date.now()-start>ms) throw Error("Timeout: "+label);
    await sleep(40);
  }
}
async function run(game,n){
  const players=Array.from({length:n},(_,seat)=>({id:"p"+seat,name:"player"+seat,seat}));
  const url=origin.replace("http","ws")+"/api/pair/"+game+"/"+randomBytes(32).toString("hex")+"/";
  const keys=players.map(()=>randomUUID()), views=players.map(()=>null), status=[], removed=[], sockets=[];
  const open=(i,resume=false)=>{
    const ws=new WS(url+i+(resume?"?resume=1":""),{origin});
    ws.on("open",()=>ws.send(JSON.stringify(["hello",keys[i],0,game==="block-duel"?players:{players,settings:{white:'off'}}])));
    ws.on("message",raw=>{
      const [kind,arg]=JSON.parse(String(raw));
      if(kind==="ping")ws.send(JSON.stringify(["pong",arg]));
      if(kind==="snapshot")views[i]=arg;
      if(kind==="status")status[i]=arg;
      if(kind==="removed")removed[i]=true;
    });
    return ws;
  };
  try{
    for(let i=n-1;i>=0;i--) sockets[i]=open(i);
    await wait(()=>views.every(Boolean),game+" join "+n);
    const send=(i,data)=>sockets[i].send(JSON.stringify(["action",1,views[i].round,data]));
    if(game==="chaos-world" || game==="tank-maze"){
      const positions=v=>game==="tank-maze"?v.view.tanks.map(t=>t.angle):v.view.fighters.map(f=>f.x);
      const before=positions(views[0]);
      for(let i=0;i<n;i++)send(i,game==="tank-maze"?
        {seq:1,forward:false,backward:false,turnLeft:true,turnRight:false,fire:false}:
        {move:before[i]<600?1:-1,aimX:1,aimY:0});
      await wait(()=>views.every(v=>v.ack===1 && positions(v).every((x,i)=>Number.isFinite(x) && x!==before[i])),game+" controls "+n);
    }
    if(game==="tien-len"){
      const hands=views.flatMap(v=>v.view.match.hand);
      assert.equal(new Set(hands).size,n*13);
      const i=views.findIndex(v=>v.view.match.turn===v.view.you);
      const {required,number,revision,hand,result}=views[i].view.match;
      assert.equal(result,null);
      send(i,{type:"play",number,revision,cards:[required??hand[0]]});
      await wait(()=>views.every(v=>v.view.match.revision>revision),game+" move");
    }
    if(game==="block-duel"){
      views.forEach(({view:{round,series}},i)=>send(i,{type:"ready",round,series}));
      await wait(()=>views.every(v=>v.view.phase==="playing"),game+" ready");
    }
    sockets[0].close();
    if(n===2){
      await wait(()=>status[1]?.[0]>0,game+" pause");
      const rev=views[1].revision;
      await sleep(700);
      assert.equal(views[1].revision,rev);
    }else{
      const rev=views[1].revision;
      await wait(()=>views[1].revision>rev+2,game+" independent");
    }
    sockets[0]=open(0,true);
    await wait(()=>status[1]?.[0]===null && views[0].revision>=views[1].revision-1,game+" resume");
    if(n===4){
      sockets[0].close();
      await sleep(21000);
      sockets[0]=open(0,true);
      await wait(()=>removed[0],game+" removal");
      const v=views[1].view;
      if(game==="tien-len")assert.equal(v.match.players[0].place,4);
      if(game==="chaos-world")assert.equal(v.fighters[0].hp,0);
      if(game==="tank-maze")assert.equal(v.tanks[0].alive,false);
      if(game==="block-duel")assert.equal(v.opponents[0].withdrawn,true);
    }
    console.log("PASS",game,n);
  }finally{sockets.forEach(s=>s.close());}
}
await Promise.all(["tien-len","tank-maze","chaos-world","block-duel"].flatMap(game=>[2,3,4].map(n=>run(game,n))));
