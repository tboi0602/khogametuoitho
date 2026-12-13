import { parsePacket, type Packet } from "../logic/fight-relay";

export const serverEnabled = process.env.NEXT_PUBLIC_FIGHT_SERVER === "1";

export function serverChannel(session: string, match: string, host: boolean,
  post: (packet: Packet) => void, paired: () => void, status: (text: string) => void) {
  let socket: WebSocket | undefined;
  let epoch = 0;
  let closed = false;
  let lastDue = 0;
  let pendingResets = 0;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let mismatches = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const ping = (ms: number | null) => window.dispatchEvent(new CustomEvent("fight-rtt", { detail: ms }));
  function clear() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    lastDue = 0;
  }
  function close() {
    closed = true;
    clear();
    clearTimeout(timeout);
    clearTimeout(watchdog);
    socket?.close();
    ping(null);
  }
  function fail() {
    if (closed) return;
    close();
    status("Mất kết nối máy chủ trận đấu. Hãy rời trận và tạo lại phòng.");
  }
  const timeout = setTimeout(fail, 60000);
  const key = new TextEncoder().encode(session + "/" + match);
  void crypto.subtle.digest("SHA-256", key).then(digest => {
    if (closed) return;
    const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,"0")).join("");
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = socket = new WebSocket(protocol + "//" + location.host + "/api/fight/" + id + (host ? "/0" : "/1"));
    ws.onclose = fail;
    ws.onerror = fail;
    ws.onmessage = event => {
      if (closed) return;
      const [kind, arg, frame, one, two, delay] = JSON.parse(event.data);
      if (kind === "ping") {
        clearTimeout(watchdog);
        watchdog = setTimeout(fail, 15000);
        ws.send(JSON.stringify(["pong",arg]));
      }
      if (kind === "rtt") ping(arg);
      if (kind === "paired") {
        clearTimeout(timeout);
        epoch = arg;
        paired();
      }
      if (kind === "mismatch" && ++mismatches === 2) {
        status("Trạng thái hai máy đang lệch. Hãy chơi lại nếu hình ảnh khác nhau.");
      }
      if (kind === "reset") {
        clear();
        epoch = arg;
        pendingResets = Math.max(0, pendingResets - 1);
        mismatches = 0;
        if (!host && parsePacket(frame,true)) post(frame);
      }
      if (kind !== "tick" || arg !== epoch || pendingResets) return;
      // The stock engine reads prediction acknowledgement from word two.
      const ack = (host ? one : two) & 0xfc00;
      const packet = ["FRAME",9,frame >> 8,frame & 255,(one >> 8) & 3,one & 255,
        (ack | (two & 1023)) >> 8,two & 255];
      const now = performance.now();
      lastDue = Math.max(lastDue,now + delay);
      if (lastDue === now && !timers.size) post(packet);
      else {
        const timer = setTimeout(() => {
          timers.delete(timer);
          post(packet);
        }, lastDue - now);
        timers.add(timer);
      }
    };
  }).catch(fail);

  return {
    close,
    send(packet: Packet) {
      if (closed || socket?.readyState !== WebSocket.OPEN) return;
      const [type, a, b, c, d, e] = packet;
      if (type === "SYNC" && host && parsePacket(packet,true)) {
        // Round-end and match-end may arrive before the first reset is echoed.
        clear();
        socket.send(JSON.stringify([epoch + pendingResets,...packet]));
        pendingResets++;
      } else if (!pendingResets && type === "FRAME" && parsePacket(packet,false)) {
        socket.send(JSON.stringify([epoch,"input",Number(b)*256+Number(c),Number(d)*256+Number(e)]));
      } else if (!pendingResets && type === "HASH" && Number.isInteger(a) && Number.isInteger(b)) {
        socket.send(JSON.stringify([epoch,"hash",a,b]));
      }
    },
  };
}
