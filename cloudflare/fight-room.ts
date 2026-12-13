import { FightClock } from "../src/games/bleach-vs-naruto/logic/server-clock";
import { parsePacket } from "../src/games/bleach-vs-naruto/logic/fight-relay";

export interface FightNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
}
type Socket = WebSocket & { accept(): void };
declare const WebSocketPair: new () => { 0: WebSocket; 1: Socket };

export function upgradeFight(request: Request, rooms?: FightNamespace) {
  const url = new URL(request.url);
  if (!rooms) return new Response(null, { status: 503 });
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket" ||
      request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });
  const match = /^\/api\/fight\/([a-f0-9]{64})\/[01]$/.exec(url.pathname);
  if (!match) return new Response(null, { status: 400 });
  return rooms.get(rooms.idFromName(match[1])).fetch(request);
}

// A short-lived Durable Object per random match. No persistent player data.
export class FightRoom {
  private sockets = new Map<number, Socket>();
  private heartbeats = new Set<ReturnType<typeof setInterval>>();
  private clock = new FightClock();
  private epoch = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private lastProgress = 0;
  private deadline = 0;

  fetch(request: Request) {
    const side = Number(new URL(request.url).pathname.at(-1));
    if (this.sockets.has(side)) return new Response(null, { status: 409 });
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    this.sockets.set(side, socket);
    let sent = 0, received = Date.now(), count = 0;
    const ping = () => {
      if (Date.now() - received > 12000 || (this.sockets.size === 1 && Date.now() - joined > 60000)) {
        this.stop();
        return;
      }
      count = 0;
      sent = Date.now();
      socket.send(JSON.stringify(["ping", sent]));
    };
    const joined = Date.now();
    const heartbeat = setInterval(ping, 2000);
    this.heartbeats.add(heartbeat);
    const disconnect = () => {
      clearInterval(heartbeat);
      if (this.sockets.get(side) === socket) this.stop();
    };
    socket.addEventListener("close", disconnect);
    socket.addEventListener("error", disconnect);
    socket.addEventListener("message", event => {
      if (this.sockets.get(side) !== socket) return;
      const raw = event.data;
      if (typeof raw !== "string" || raw.length > 256 || ++count > 480) return this.stop();
      let msg: unknown;
      try { msg = JSON.parse(raw); } catch { return this.stop(); }
      if (!Array.isArray(msg)) return this.stop();
      const now = Date.now();
      if (msg[0] === "pong" && sent && msg[1] === sent) {
        received = now;
        const ms = now - sent;
        sent = 0;
        this.clock.seats[side].sample(ms);
        socket.send(JSON.stringify(["rtt", ms]));
        return;
      }
      if (this.sockets.size !== 2 || msg[0] !== this.epoch) return;
      const [, kind, frame, value] = msg;
      if (kind === "SYNC") {
        if (side || !parsePacket(msg.slice(1), true)) return;
        this.resetRound();
        this.broadcast(["reset", ++this.epoch, msg.slice(1)]);
        return;
      }
      if (!Number.isInteger(frame) || frame < 0 || frame > 65535 || !Number.isInteger(value)) return;
      if (kind === "hash") {
        if (this.clock.compare(side, frame, value) === false) this.broadcast(["mismatch", frame]);
      } else if (kind === "input" && value >= 0 && value <= 65535) {
        if (this.clock.input(side, frame, value, now) && !this.timer &&
            this.clock.seats.every(s => s.ack >= 0)) {
          this.lastProgress = this.deadline = now;
          this.advance();
        }
      }
    });
    ping();
    if (this.sockets.size === 2) this.broadcast(["paired", this.epoch]);
    return new Response(null, { status: 101, webSocket: client } as ResponseInit);
  }

  private advance = () => {
    const now = Date.now();
    const pair = this.clock.tick(now);
    if (pair) {
      this.lastProgress = now;
      for (const [seat, socket] of this.sockets) {
        socket.send(JSON.stringify(["tick", this.epoch, ...pair, Math.round(this.clock.compensation(seat))]));
      }
    } else if (now - this.lastProgress > 12000) return this.stop();
    this.deadline = Math.max(now, this.deadline + 1000 / 30);
    this.timer = setTimeout(this.advance, Math.max(1, Math.round(this.deadline - now)));
  };

  private broadcast(packet: unknown[]) {
    const data = JSON.stringify(packet);
    for (const socket of this.sockets.values()) socket.send(data);
  }

  private resetRound() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.clock.reset();
  }

  private stop() {
    this.resetRound();
    const sockets = Array.from(this.sockets.values());
    this.sockets.clear();
    for (const socket of sockets) {
      if (socket.readyState === 1) socket.close(1000, "Match closed");
    }
    for (const heartbeat of this.heartbeats) clearInterval(heartbeat);
    this.heartbeats.clear();
    this.epoch = 0;
  }
}
