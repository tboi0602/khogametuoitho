type Packet = unknown[];
import { budget } from "./reconnect";

export function reconnectingSocket(url:string, side:number, receive:(packet:unknown[])=>void,
  status:(message:string)=>void, metadata?:unknown, timeoutMs?:number) {
  const key=crypto.randomUUID();
  const multi=(Array.isArray(metadata)?metadata:(metadata as {players?:unknown[]}|undefined)?.players ?? []).length>2;
  const controls=new Map<number,Packet>();
  let socket:WebSocket|undefined;
  let stopped=false, joined=false, ready=false, paired=false;
  let seq=0, serial=0, left=budget, last=performance.now();
  let retry:ReturnType<typeof setTimeout>|undefined;
  let watchdog:ReturnType<typeof setTimeout>|undefined;
  let countdown:ReturnType<typeof setInterval>|undefined;
  const cancel="Hủy trận vì không xác định được kết nối. Không tính thắng thua.";
  function close(){
    stopped=true;
    clearTimeout(retry);
    clearTimeout(watchdog);
    clearInterval(countdown);
    socket?.close();
  }
  function end(message:string){
    close();
    status(message);
  }
  function reconnect(){
    if(stopped || retry) return;
    ready=false;
    clearTimeout(watchdog);
    const previous=socket;
    socket=undefined;
    previous?.close();
    const show=()=>{
      const ms=left-(performance.now()-last);
      if(ms < -40000) return end("Không nhận được kết quả từ máy chủ. Hãy rời trận.");
      status(!paired ? "Đang kết nối máy chủ…" : ms>0 ?
        (multi?"Đang nối lại · Còn ":"Tạm dừng · Đang nối lại · Còn ")+Math.ceil(ms/1000)+" giây" : "Hết thời gian nối lại · Đang xác nhận kết quả…");
    };
    if(!countdown){
      countdown=setInterval(show,250);
      show();
    }
    if(!stopped) retry=setTimeout(connect,400);
  }
  function send(packet:Packet){
    if(ready && socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify(packet));
  }
  function connect(){
    retry=undefined;
    if(stopped) return;
    const ws=socket=new WebSocket(url+(joined?"?resume=1":""));
    watchdog=setTimeout(reconnect,timeoutMs ?? 3000);
    ws.onopen=()=>{if(ws===socket) ws.send(JSON.stringify(["hello",key,seq,metadata]));};
    ws.onerror=()=>{if(ws===socket&&!stopped) reconnect();};
    ws.onclose=e=>{
      if(ws!==socket||stopped) return;
      if(e.code===4003) return end(cancel);
      reconnect();
    };
    ws.onmessage=event=>{
      if(ws!==socket||stopped) return;
      clearTimeout(watchdog);
      watchdog=setTimeout(reconnect,timeoutMs ?? 2800);
      const [kind,arg,data]=JSON.parse(event.data);
      if(kind==="removed")return end("Bạn đã hết 20 giây kết nối lại và bị loại khỏi trận này.");
      if(kind==="complete") return end("Trận đã kết thúc. Kết quả được giữ nguyên.");
      if(kind==="end") return end(arg==="cancel" ? cancel :
        "P"+(arg+1)+" đã hết 20 giây nối lại. "+(arg===side?"Bạn thua trận.":"Bạn thắng trận."));
      if(kind==="hello"||kind==="ack"){
        for(const id of controls.keys()) if(id<=arg) controls.delete(id);
        if(kind==="hello"){
          joined=ready=true;
          for(const [id,packet] of controls) send(["control",id,packet]);
        }
        return;
      }
      last=performance.now();
      if(kind==="snapshot"){paired=true;receive([kind,arg]);}
      else if(kind==="status"){
        clearInterval(countdown);
        countdown=undefined;
        left=data;
        const missing=arg.findIndex((v:unknown)=>v!==null);
        status(missing<0?"":"Tạm dừng · Chờ P"+(missing+1)+" nối lại · Còn "+Math.ceil(arg[missing]/1000)+" giây");
      } else if(kind==="event"){
        if(arg!==seq+1) return end(cancel);
        seq=arg;
        if(data[0]==="paired") paired=true;
        receive(data);
      } else if(kind==="ping") send(["pong",arg]);
      else receive([kind,arg]);
    };
  }
  connect();
  return {close,send,control(packet:Packet){
    if(stopped) return;
    if(controls.size>=32) return end(cancel);
    controls.set(++serial,packet);
    send(["control",serial,packet]);
  }};
}
