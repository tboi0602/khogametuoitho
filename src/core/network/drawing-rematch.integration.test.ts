import { afterEach, expect, it, vi } from "vitest";
import { PairRoom } from "../../../cloudflare/pair-room";
import { createPairRuntime } from "./pair-runtime";
import { createViewSync } from "../../games/ve-doan-tu/client/view-sync";
import type { View } from "../../games/ve-doan-tu/logic/types";
import { getRematchRoom, type RoomState } from "../room/room";
import { preserveMatchSettings } from "../room/preserve-match-settings";
import { createRematchRequest } from "../room/rematch-request";

afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each([2, 4, 6, 10])("plays ten five-round matches with %i players without stale connections", async count => {
  vi.useFakeTimers();
  vi.setSystemTime(10000);
  const rooms = new Map<string, PairRoom>();
  const browsers: BrowserSocket[] = [];
  let slowHost = count === 2;
  let holdHostPacketsUntil = 0;
  let accepted: ServerSocket;
  class ServerSocket {
    readyState = 1;
    client?: BrowserSocket;
    listeners = new Map<string, (event: { data: string }) => void>();
    accept() {}
    addEventListener(name: string, fn: (event: { data: string }) => void) { this.listeners.set(name, fn); }
    send(data: string) {
      const delay = this.client?.host ? Math.max(10, holdHostPacketsUntil - Date.now()) : 10;
      setTimeout(() => { if (this.client?.readyState === 1) this.client.onmessage?.({ data }); }, delay);
    }
    close(code = 1000) {
      if (this.readyState !== 1) return;
      this.readyState = 3;
      setTimeout(() => {
        this.listeners.get("close")?.({ data: "" });
      }, 0);
      // WebSocket delivers messages already sent before its close frame.
      setTimeout(() => {
        if (this.client) this.client.readyState = 3;
        this.client?.onclose?.({ code });
      }, 10);
    }
  }
  class BrowserSocket {
    readonly host: boolean;
    static OPEN = 1;
    readyState = 0;
    server?: ServerSocket;
    onopen?: () => void;
    onmessage?: (event: { data: string }) => void;
    onclose?: (event: { code: number }) => void;
    onerror?: () => void;
    constructor(url: string) {
      this.host = new URL(url).pathname.endsWith("/0");
      browsers.push(this);
      setTimeout(() => {
        if (this.readyState === 3) return;
        const request = new URL(url.replace(/^ws/, "http"));
        const key = request.pathname.split("/").slice(0, -1).join("/");
        const room = rooms.get(key) ?? new PairRoom();
        rooms.set(key, room);
        request.searchParams.set("seats", "10");
        room.fetch(new Request(request));
        this.server = accepted;
        accepted.client = this;
        this.readyState = 1;
        this.onopen?.();
      }, 10);
    }
    send(data: string) {
      const delay = slowHost && this.host && JSON.parse(data)[0] !== "hello" ? 2600 : 10;
      setTimeout(() => {
        if (this.server?.readyState === 1) this.server.listeners.get("message")?.({ data });
      }, delay);
    }
    close() { this.readyState = 3; this.server?.close(); }
  }
  vi.stubGlobal("WebSocketPair", class { 0 = {}; 1 = accepted = new ServerSocket(); });
  vi.stubGlobal("WebSocket", BrowserSocket);
  vi.stubGlobal("Response", class {});
  vi.stubGlobal("location", { origin: "https://example.org" });
  const window = new EventTarget();
  vi.stubGlobal("window", window);
  const terminal: string[] = [];
  const pauses: string[] = [];
  window.addEventListener("pair-status", event => {
    const { message } = (event as CustomEvent).detail;
    if (message.includes("Chờ P")) pauses.push(message);
    if (/Hủy trận|Hết thời gian|Không kết nối|Không nhận được|đã hết/.test(message)) terminal.push(message);
  });
  const players = Array.from({ length: count }, (_, seat) => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  const settings = { rounds: 5, choices: "1" };
  let hostRoom: RoomState = { code: "0001", sessionId: "session", gameId: "ve-doan-tu", phase: "playing", minPlayers: 2, maxPlayers: 10,
    rulesConfig: settings, members: players.map(p => ({ ...p, connected: true, ready: false, host: p.seat === 0 })) };
  let guestRoom = structuredClone(hostRoom);
  const rematch = createRematchRequest();
  let launches = 0;
    const latest: View[] = [];
    const runtimes: ReturnType<typeof createPairRuntime<View>>[] = [];
    const syncs = players.map((player, side) => {
      const sync = createViewSync(action => runtimes[side].dispatch(action));
      runtimes.push(createPairRuntime<View>("ve-doan-tu", "session", "persistent", players, player.id, view => {
        latest[side] = view;
        sync.receive(view);
        if (side === 0 && view.phase === "final") hostRoom = { ...hostRoom, phase: "finished" };
      }, undefined, { settings }));
      return sync;
    });
    await vi.waitFor(() => expect(latest.filter(Boolean)).toHaveLength(count));
    if (slowHost) {
      // P1 receives snapshots but its replies take longer than a ping retry.
      vi.advanceTimersByTime(8000);
      expect(pauses).toEqual([]);
      expect(browsers).toHaveLength(2);
      slowHost = false;
      vi.advanceTimersByTime(3000);
      // Buffer the opposite direction longer than the default client watchdog.
      holdHostPacketsUntil = Date.now() + 3200;
      vi.advanceTimersByTime(4000);
      expect(pauses).toEqual([]);
      expect(browsers).toHaveLength(2);
    }
    expect(await runtimes[1].restart()).toBe(false);
    const premature=runtimes[0].restart();
    vi.advanceTimersByTime(100);
    expect(await premature).toBe(false);
  for (let match = 0; match < 10; match++) {
    if(match===2){
      // A broken connection rejoins the existing seat/epoch, not a new game.
      browsers[1].close();
      vi.advanceTimersByTime(1200);
      expect(browsers.filter(s=>s.readyState===1)).toHaveLength(count);
      expect(latest[1].matchId).toBe(latest[0].matchId);
    }
    for (let turn = 0; turn < count * 5; turn++) {
      expect(latest[0].phase).toBe("drawing");
      const drawer = players.findIndex(p => p.id === latest[0].drawerId);
      runtimes[drawer].dispatch({ type: "op", ops: [["b", "pen", 0, 8, 20, 20], ["p", 1, 1]] });
      vi.advanceTimersByTime(200);
      for (const [side, runtime] of runtimes.entries()) {
        if (side !== drawer) runtime.dispatch({ type: "guess", text: latest[drawer].word });
      }
      vi.advanceTimersByTime(6300);
    }
    expect(latest.map(v => v.phase)).toEqual(players.map(() => "final"));
    if(match===4){
      const finishedId=latest[0].matchId;
      // A guest cannot trigger a transition, even by bypassing the UI.
      browsers.at(-1)!.send(JSON.stringify(["restart",match]));
      vi.advanceTimersByTime(100);
      expect(latest[0].matchId).toBe(finishedId);
      browsers.at(-1)!.close();
      vi.advanceTimersByTime(100);
      const offlineRestart=runtimes[0].restart();
      vi.advanceTimersByTime(100);
      expect(await offlineRestart).toBe(false);
      vi.advanceTimersByTime(1200);
      expect(latest.every(v=>v.matchId===finishedId && v.phase==="final")).toBe(true);
    }
    expect(hostRoom.phase).toBe("finished");
    const oldConfig = guestRoom.rulesConfig;
    for (let update = 0; update < 3; update++) guestRoom = preserveMatchSettings(guestRoom, structuredClone(hostRoom), true);
    expect(guestRoom.rulesConfig).toBe(oldConfig);
    expect(getRematchRoom(guestRoom)).not.toBeNull();
    const launch = async () => {
      const next = getRematchRoom(hostRoom);
      if (!next) return false;
      if(!await runtimes[0].restart()) return false;
      launches++;
      hostRoom = { ...next, phase: "playing" };
      return true;
    };
    const oldId=latest[0].matchId;
    const requests=Promise.all([rematch.run(launch), rematch.run(launch)]);
    await Promise.resolve();
    vi.advanceTimersByTime(200);
    expect(await requests).toEqual([true, true]);
    expect(latest.every(v=>v.matchId!==oldId && v.phase==="drawing")).toBe(true);
    expect(latest[0].players?.every(p=>p.score===0)).toBe(true);
    // Late ink and duplicate restart from the previous epoch cannot reset or
    // mutate the new game, even though the round number is again 1.
    const newId=latest[0].matchId;
    browsers[0].send(JSON.stringify(["action",999999,1,{type:"op",ops:[["c"]]},match]));
    browsers[0].send(JSON.stringify(["action",999999,1,{type:"ack",turn:1,ops:999,log:999,scoresRev:999},match]));
    browsers[0].send(JSON.stringify(["action",999999,1,{type:"resync",turn:1,ops:0,log:0},match]));
    browsers[0].send(JSON.stringify(["restart",match]));
    vi.advanceTimersByTime(200);
    expect(latest[0].matchId).toBe(newId);
    expect(latest[0].ops.total).toBe(0);
    guestRoom = preserveMatchSettings(guestRoom, structuredClone(hostRoom), true);
    expect(browsers.filter(socket => socket.readyState === 1)).toHaveLength(count);
  }
  expect(launches).toBe(10);
  expect(browsers).toHaveLength(count+2); // Only the two deliberately broken sockets reopen.
  expect(terminal).toEqual([]);
  // Leaving permanently must not resurrect the host or launch another match.
  runtimes[0].dispose();
  vi.advanceTimersByTime(22000);
  expect(await runtimes[0].restart()).toBe(false);
  expect(browsers).toHaveLength(count+2);
  syncs.forEach(sync => sync.dispose());
  runtimes.forEach(runtime => runtime.dispose());
  vi.advanceTimersByTime(30000);
  expect(vi.getTimerCount()).toBe(0);
}, 60000);
