import { afterEach, expect, it, vi } from "vitest";
import { PairRoom } from "../../../cloudflare/pair-room";
import { createPairRuntime } from "./pair-runtime";
import { createViewSync } from "../../games/ve-doan-tu/client/view-sync";
import type { View } from "../../games/ve-doan-tu/logic/types";
import { getRematchRoom, type RoomState } from "../room/room";
import { preserveMatchSettings } from "../room/preserve-match-settings";
import { createRematchRequest } from "../room/rematch-request";

afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("plays ten five-round matches over real socket/runtime handlers without stale connections", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(10000);
  const rooms = new Map<string, PairRoom>();
  const browsers: BrowserSocket[] = [];
  let accepted: ServerSocket;
  class ServerSocket {
    readyState = 1;
    client?: BrowserSocket;
    listeners = new Map<string, (event: { data: string }) => void>();
    accept() {}
    addEventListener(name: string, fn: (event: { data: string }) => void) { this.listeners.set(name, fn); }
    send(data: string) {
      setTimeout(() => { if (this.client?.readyState === 1) this.client.onmessage?.({ data }); }, 10);
    }
    close(code = 1000) {
      if (this.readyState !== 1) return;
      this.readyState = 3;
      if (this.client) this.client.readyState = 3;
      setTimeout(() => {
        this.listeners.get("close")?.({ data: "" });
        this.client?.onclose?.({ code });
      }, 0);
    }
  }
  class BrowserSocket {
    static OPEN = 1;
    readyState = 0;
    server?: ServerSocket;
    onopen?: () => void;
    onmessage?: (event: { data: string }) => void;
    onclose?: (event: { code: number }) => void;
    onerror?: () => void;
    constructor(url: string) {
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
      setTimeout(() => {
        if (this.server?.readyState === 1) this.server.listeners.get("message")?.({ data });
      }, 10);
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
  window.addEventListener("pair-status", event => {
    const { message } = (event as CustomEvent).detail;
    if (/Hủy trận|Hết thời gian|Không kết nối|Không nhận được|đã hết/.test(message)) terminal.push(message);
  });
  const players = [0, 1].map(seat => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  const settings = { rounds: 5, choices: "1" };
  let hostRoom: RoomState = { code: "0001", sessionId: "session", gameId: "ve-doan-tu", phase: "playing", minPlayers: 2, maxPlayers: 10,
    rulesConfig: settings, members: players.map(p => ({ ...p, connected: true, ready: false, host: p.seat === 0 })) };
  let guestRoom = structuredClone(hostRoom);
  const rematch = createRematchRequest();
  let launches = 0;
  for (let match = 0; match < 10; match++) {
    const latest: View[] = [];
    const runtimes: ReturnType<typeof createPairRuntime<View>>[] = [];
    const syncs = players.map((player, side) => {
      const sync = createViewSync(action => runtimes[side].dispatch(action));
      runtimes.push(createPairRuntime<View>("ve-doan-tu", "session", `match-${match}`, players, player.id, view => {
        latest[side] = view;
        sync.receive(view);
        if (side === 0 && view.phase === "final") hostRoom = { ...hostRoom, phase: "finished" };
      }, undefined, { settings }));
      return sync;
    });
    await vi.waitFor(() => expect(latest.filter(Boolean)).toHaveLength(2));
    for (let turn = 0; turn < 10; turn++) {
      expect(latest[0].phase).toBe("drawing");
      const drawer = players.findIndex(p => p.id === latest[0].drawerId);
      runtimes[drawer].dispatch({ type: "op", ops: [["b", "pen", 0, 8, 20, 20], ["p", 1, 1]] });
      vi.advanceTimersByTime(200);
      runtimes[1 - drawer].dispatch({ type: "guess", text: latest[drawer].word });
      vi.advanceTimersByTime(6300);
    }
    expect(latest.map(v => v.phase)).toEqual(["final", "final"]);
    expect(hostRoom.phase).toBe("finished");
    const oldConfig = guestRoom.rulesConfig;
    for (let update = 0; update < 3; update++) guestRoom = preserveMatchSettings(guestRoom, structuredClone(hostRoom), true);
    expect(guestRoom.rulesConfig).toBe(oldConfig);
    expect(getRematchRoom(guestRoom)).not.toBeNull();
    const launch = async () => {
      const next = getRematchRoom(hostRoom);
      if (!next) return false;
      launches++;
      hostRoom = { ...next, phase: "playing" };
      return true;
    };
    expect(await Promise.all([rematch.run(launch), rematch.run(launch)])).toEqual([true, true]);
    guestRoom = preserveMatchSettings(guestRoom, structuredClone(hostRoom), true);
    syncs.forEach(sync => sync.dispose());
    runtimes.forEach(runtime => runtime.dispose());
    vi.advanceTimersByTime(200);
    expect(browsers.filter(socket => socket.readyState !== 3)).toHaveLength(0);
  }
  expect(launches).toBe(10);
  expect(browsers).toHaveLength(20); // No reconnect storm or duplicate match sockets.
  expect(terminal).toEqual([]);
  vi.advanceTimersByTime(30000);
  expect(vi.getTimerCount()).toBe(0);
}, 20000);
