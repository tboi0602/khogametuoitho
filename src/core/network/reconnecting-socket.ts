type Packet = unknown[];
/** A passing state. `seats` are the other players being waited for, empty when it is our own link. */
export type Wait = { seats: number[] };

export function reconnectingSocket(url:string, side:number, receive:(packet:unknown[])=>void,
  status:(message:string,wait?:Wait)=>void, metadata?:unknown, timeoutMs?:number, key:string=crypto.randomUUID()) {
  const controls=new Map<number,Packet>();
  let socket:WebSocket|undefined;
  let stopped=false, joined=false, ready=false, paired=false;
  let seq=0, serial=0;
  let retry:ReturnType<typeof setTimeout>|undefined;
  let watchdog:ReturnType<typeof setTimeout>|undefined;
  const cancel="Hủy trận vì không xác định được kết nối. Không tính thắng thua.";
  function close(){
    stopped=true;
    clearTimeout(retry);
    clearTimeout(watchdog);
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
    // The seat is held, so keep trying for as long as this page is open.
    if(!paired) status("Đang kết nối máy chủ…");
    else status("Mất kết nối, đang nối lại…",{seats:[]});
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
      const [kind,arg,data,away]=JSON.parse(event.data);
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
      if(kind==="snapshot"){paired=true;receive([kind,arg]);}
      else if(kind==="status"){
        const seats=((Array.isArray(away) ? away : []) as number[]).filter(i=>i!==side);
        if(!seats.length) status("");
        else status(seats.map(i=>"P"+(i+1)).join(", ")+" đang mất kết nối",{seats});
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
