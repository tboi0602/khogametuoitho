import {deliver} from "../../src/games/bleach-vs-naruto/client/deliver"
import {serverChannel} from "../../src/games/bleach-vs-naruto/client/server-channel"
const match=crypto.randomUUID(), ready=[],paired=[], list=[],ws=[], frames=[[],[]],sent=[[],[]],states=[[],[]],ts=()=>Math.round(performance.now())
window.data={arrivals:[[],[]],wire:[[],[]],early:[],presses:[],ready,paired,frames,sent,states,log:[]}
const paint=[]
function monitor(now) {
 if(frames[0].length)paint.push(Math.round(now))
 requestAnimationFrame(monitor)
}
requestAnimationFrame(monitor)
window.paint=paint
const report=(...args)=>data.log.push([ts(),...args])
const delayed=window.delayedSeat ?? 1
const held=[]
let stalled=false
function post(i,v){
 if(i===delayed && v[0]==="FRAME" && v[1]===9 && v[2]*256+v[3]===614 && !stalled){
  stalled=true;report("pause")
  setTimeout(()=>{report("resume");for(const item of held.splice(0))deliver(list[delayed],item)},500)
  held.push(v);return
 }
 if(i===delayed&&held.length){held.push(v);return}
 deliver(list[i],v)
}
let started=false
const connect=[]
function start(){
 if(ready[0]&&ready[1]&&!ws.length) connect.forEach(f=>f())
 if(!started&&ready[0]&&ready[1]&&paired[0]&&paired[1]){
 started=true;post(0,["START"]);post(1,["START"])
 }
}
const Native=window.WebSocket
const links=[]
// Emulate variable path delay without reordering WebSocket packets.
function schedule(ws,direction,fn) {
 const now=performance.now()
 const burst=window.soak && (now+ws.side*5100)%13700<160 ? 260 : 0
 const base=window.jitterTest ? 45+15*Math.sin(now/850+ws.side)+
   ((now+ws.side*3000)%7300<180?60:0) : window.testRtt/2
 const queue=ws[direction]??=[]
 queue.push({due:now+base+burst,fn})
 if(queue.length!==1)return
 function drain(){
  while(queue.length){
   const wait=queue[0].due-performance.now()
   if(wait>0){setTimeout(drain,Math.ceil(wait));return}
   queue.shift().fn()
  }
 }
 drain()
}
window.dropSeat=(i,ms)=>{
 report("drop",i)
 links[i].close()
 window.blocked=i
 setTimeout(()=>{window.blocked=-1;report("online",i)},ms)
}
window.WebSocket=class extends Native{
 constructor(url){
  super(url)
  this.side=Number(new URL(url).pathname.at(-1))
  links[this.side]=this
 }
 set onmessage(fn){super.onmessage=e=>{
  const arrived=ts()
  schedule(this,"inbound",()=>{
  if(window.blocked===this.side || links[this.side]!==this)return
  const msg=JSON.parse(e.data)
  const [kind,,n,a,b]=msg[0]==="event"?msg[2]:msg
  if(kind==="tick"){
   frames[this.side].push([ts(),n,a&1023,b&1023])
   data.arrivals[this.side][n]=arrived
  }
  fn(e)
 })}}
 send(v){
  const queued=ts()
  schedule(this,"outbound",()=>{
   if(this.readyState!==1||window.blocked===this.side)return
   super.send(v)
   const [,kind,,word]=JSON.parse(v)
   if(kind==="input")data.wire[this.side].push([queued,ts(),word&1023])
  })
 }
}
window.addEventListener("message",e=>receive(list.findIndex(f=>f.contentWindow===e.source),e.data))
function receive(i,p){
 if(i<0||!Array.isArray(p))return
 if(p[0]==="READY"){report(i,["READY"]);ready[i]=true;start();return}
 if(p[0]==="STATE")states[i].push([ts(),...p.slice(1)])
 if(p[0]==="FRAME" && window.duelStart!==undefined){
  // Both movie clients send the same timed drill through the normal socket.
  const f=p[2]*256+p[3]-window.duelStart
  if(f>=0 && f<900){
   const phase=f%150
   const mask=phase<18?(i?128:64):phase<25?32:phase>=35&&phase<42?4:
    phase>=60&&phase<67?2:phase>=85&&phase<92?1:phase>=120&&phase<124?16:0
   p[5]=mask
  }
 }
 if(p[0]==="FRAME")sent[i].push([ts(),p[2]*256+p[3],(p[4]*256+p[5])&1023])
 if(["STATE","SYNC","FRAME"].includes(p[0]))ws[i].send(p)
 if(["SELECT","CURSOR"].includes(p[0])) {report(i,p);ws[i].send(p)}
}
for(let i=0;i<2;i++){
 const f=document.createElement("iframe")
 f.addEventListener("fight-sample",e=>{
  e.preventDefault()
  receive(i,e.detail)
 })
 f.addEventListener("fight-action",e=>{
  if(window.pollOnly||!frames[i].length)return
  data.early.push([ts(),i,e.detail])
  ws[i].send(["ACTION",e.detail])
 })
 f.onload=()=>f.contentWindow.addEventListener("keydown",e=>{
  if(!e.repeat && frames[i].length>0 && ["j","u","i","o"].includes(e.key))
   data.presses.push([ts(),i,e.key])
 },true)
 f.src="/games/bleach-vs-naruto/player/index.html?mode="+(i?"guest":"host")+"&server=1&duration=-1&health=500"
 f.style="width:600px;height:450px;border:0"
 document.body.append(f);list.push(f)
 connect.push(()=>ws.push(serverChannel("test",match,!i,p=>post(i,p),()=>{paired[i]=true;start()},x=>report(x))))
}
