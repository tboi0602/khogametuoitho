import { InputDelay } from "../logic/input-delay";
import { ActionInput } from "../logic/action-input";
import { reconnectingSocket } from "../../../core/network/reconnecting-socket";
import { FrameWindow } from "../logic/frame-window";
import { fightSample } from "../../../core/diagnostics/monitor";
import { statePacket, validState } from "../logic/checkpoints";
import { parsePacket, type Packet } from "../logic/fight-relay";

export { fightServerPreview as serverEnabled } from "../../../core/network/match-transport";

export function serverChannel(session: string, match: string, host: boolean,
  post: (packet: Packet) => void, paired: () => void, status: (text: string) => void, peer: (packet:Packet)=>void = post) {
  let socket: ReturnType<typeof reconnectingSocket> | undefined;
  let paused=false;
  let epoch = 0;
  let repairs = 0;
  let previousRtt: number | undefined;
  let jitter = 0;
  const actions = new ActionInput();
  const windowed = new FrameWindow();
  const inputs = new InputDelay();
  let closed = false;
  let pendingResets = 0;

  const ping = (ms: number | null) => window.dispatchEvent(new CustomEvent("fight-rtt", { detail: ms }));
  function close() {
    closed = true;
    clearTimeout(timeout);

    socket?.close();
    ping(null);
  }
  function fail() {
    if (closed) return;
    close();
    status("Mất kết nối máy chủ trận đấu. Hãy rời trận và tạo lại phòng.");
  }
  const timeout = setTimeout(fail, 120000);
  const key = new TextEncoder().encode(session + "/" + match);
  void crypto.subtle.digest("SHA-256", key).then(digest => {
    if (closed) return;
    const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,"0")).join("");
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const url=protocol + "//" + location.host + "/api/fight/" + id + (host ? "/0" : "/1");
    socket=reconnectingSocket(url,host?0:1,incoming=>{
      if (closed) return;
      const [kind,arg,frame,one,two,...state]=incoming as [string,number,number,number,number,...number[]];
      if(kind==="peer"){
        const other=parsePacket(incoming[1],!host);
        if(other) peer(other);
        return;
      }
      if (kind === "rtt" && !paused) {
        if (previousRtt !== undefined) {
          jitter += (Math.abs(arg - previousRtt) - jitter) / 4;
        }
        previousRtt = arg;
        ping(arg);
        fightSample({rtt:arg, jitter});
      }
      if (kind === "paired") {
        clearTimeout(timeout);
        epoch = arg;
        paired();
      }
      if (kind === "reset") {
        actions.reset();
        inputs.reset();
        windowed.reset();
        repairs = 0;
        fightSample("reset");
        epoch = arg;
        pendingResets = Math.max(0, pendingResets - 1);
        const reset=parsePacket(incoming[2],true);
        if (!host && reset) post(reset);
      }
      if (kind !== "tick" || arg !== epoch || pendingResets) return;
      // The stock engine reads prediction acknowledgement from word two.
      const ack = (host ? one : two) & 0xfc00;
      const packet = ["FRAME",9,frame >> 8,frame & 255,(one >> 8) & 3,one & 255,
        (ack | (two & 1023)) >> 8,two & 255];
      // Ordered WebSocket delivery plus the engine queue handles jitter.
      // Additional per-packet timers can reorder frames and amplify stalls.
      const correction = validState(state) ? statePacket(frame,state) : null;
      if (correction) repairs++;
      if (!paused) inputs.confirm(frame,host ? one : two,performance.now());
      fightSample({tick:frame,repairs});
      if (!windowed.push(frame, () => {
        if (correction) post(correction);
        post(packet);
      })) fail();
    },message=>{
      if (closed) return;
      if (message) clearTimeout(timeout);
      if (paused!==Boolean(message)) {
        paused=Boolean(message);
        previousRtt = undefined;
        jitter = 0;
        if (paused) ping(null);
        actions.reset();
        inputs.reset();
        fightSample("reset");
        status(message);
      } else if(message) status(message);
    });
  }).catch(fail);

  return {
    close,
    send(packet: Packet) {
      if (closed || !socket) return;
      const [type, a, b, c, d, e] = packet;
      if (type === "ACTION") {
        if (paused || pendingResets) return;
        const now = performance.now();
        const edge = actions.press(a, now);
        if (edge) {
          inputs.send(edge[1],now);
          socket.send([epoch,"input",...edge]);
        }
        return;
      }
      if(type==="SELECT") return socket.control(packet);
      if(type==="CURSOR") return socket.send(packet);
      if (type === "SYNC" && host && parsePacket(packet,true)) {
        // Round-end and match-end may arrive before the first reset is echoed.
        socket.control(packet);
        pendingResets++;
      } else if (!pendingResets && type === "FRAME" && parsePacket(packet,false)) {
        const frame = Number(b)*256+Number(c);
        let keys = Number(d)*256+Number(e);
        if (!paused) {
          const now = performance.now();
          keys = actions.sample(frame, keys, now);
          inputs.send(keys,now);
        }
        windowed.consumed(frame);
        const inputDelay = inputs.consumed(frame,performance.now());
        fightSample(inputDelay === undefined ? {engine:frame} : {engine:frame,inputDelay});
        if(!paused) socket.send([epoch,"input",frame,keys]);
      } else if (!pendingResets && type === "STATE" && Number.isInteger(a) && validState(b)) {
        if(!paused) socket.send([epoch,"state",a,b]);
      }
    },
  };
}
