"use client";
import { fightSample } from "@/core/diagnostics/monitor";
import { policyNow, policyStatus, refreshPolicy } from "@/core/release/client";
import { canPlay } from "@/core/release/policy";


import { useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { getRoomRtt } from "@/core/network/ping";
import { createFramePacer, fightRules, parsePacket, selectionGuard, type Packet } from "../logic/fight-relay";

import { normalizeMatch } from "../logic/match-settings";
import { serverChannel } from "./server-channel";
import { usesFightServer } from "@/core/network/room-connection";
import { deliver } from "./deliver";
import FightScreen from "./FightScreen";

const playerPage = "/games/bleach-vs-naruto/player/index.html";

export default function FightGame({ mode, players, playerId, sessionId, matchId, transport, rulesConfig, onExit }: GameViewProps<unknown>) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [disconnected, setDisconnected] = useState("");
  const [status, setStatus] = useState("Đang tải game…");
  const serverEnabled = usesFightServer();
  useEffect(() => {
    let active = true;
    async function onFinish(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== location.origin ||
          !Array.isArray(event.data) || event.data[0] !== "MATCH_FINISHED") return;
      const policy = await refreshPolicy();
      if (active && !canPlay(policy, "bleach-vs-naruto", mode === "local" ? "local-2" : "online-2")) onExit();
    }
    window.addEventListener("message", onFinish);
    return () => { active = false; window.removeEventListener("message", onFinish); };
  }, [mode, onExit]);
  useEffect(() => {
    if (mode === "local") return;
    const host = mode === "host";
    const pace = createFramePacer();
    const acceptSelection = selectionGuard();
    function allowed(packet: Packet, fromHost: boolean) {
      if (packet[0] !== "SELECT" && packet[0] !== "CURSOR") return true;
      // After pairing, a failed background poll must not swallow a one-shot
      // selection. Explicit locks still apply, and onFinish rechecks rematches.
      const policy = policyNow();
      const unavailable = started && serverEnabled && policyStatus(policy) !== null;
      if (packet[0] === "SELECT" && !unavailable && !canPlay(policy, "bleach-vs-naruto", "online-2")) {
        setStatus("Chế độ đang hoàn thiện. Không thể bắt đầu trận mới.");
        return false;
      }
      if (acceptSelection(packet, fromHost)) return true;
      if (packet[0] === "SELECT" && packet[1] === 3) {
        setStatus("Lựa chọn nhân vật không khớp. Hãy rời trận và vào lại phòng.");
      }
      return false;
    }
    let loaded = false;
    let peerReady = false;
    let started = false;
    const post = (packet: Packet) => deliver(frame.current,packet);
    let connected = !serverEnabled;
    let channel: ReturnType<typeof serverChannel> | undefined;
    // Each engine joins after loading. Pairing replaces the lobby handshake.
    function connectIfReady() {
      if (!serverEnabled || !loaded || channel) return;
      channel = serverChannel(sessionId,matchId,host,post,() => {
        connected = true;
        receive(["READY"]);
      },message => {
        clearInterval(retry);
        setDisconnected(message);
      },receive);
    }
    function receive(packet: Packet) {
      if (channel && (packet[0] === "FRAME" || packet[0] === "SYNC")) return;
      if (packet[0] === "READY") {
        peerReady = true;
        connectIfReady();
        if (connected && loaded && !started) {
          started = true;
          clearInterval(retry);
          if(!serverEnabled) send(["READY"]);
          post(["START"]);
          setStatus(host ? "Bạn là P1. Chọn đấu sĩ và trợ thủ của 1P, sau đó chọn bản đồ." : "Bạn là P2. Chọn đấu sĩ và trợ thủ của 2P. Chủ phòng chọn bản đồ.");
        }
      } else if (started && allowed(packet, !host)) post(host && transport ? pace(packet, getRoomRtt(transport)) : packet);
    }
    const runtime = serverEnabled ? null : createGameRuntime({
      rules: fightRules, mode, players, playerId, sessionId, matchId, transport,
      settings: players.find(p => p.id !== playerId)?.id ?? "", random: Math.random,
      onView(view) {
        if (!host) {
          const packet = parsePacket(view, true);
          if (packet) receive(packet);
        }
      },
    });
    function send(packet: Packet) {
      if (!runtime) return channel?.send(packet);
      if (!runtime.state) return runtime.dispatch(packet);
      runtime.state.outgoing = packet;
      runtime.publish();
      runtime.state.outgoing = null;
    }
    function fromGame(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== location.origin) return;
      if (channel && event.data?.[0] === "PAINT" && Number.isInteger(event.data[1])) {
        fightSample({paint:event.data[1]});
        return;
      }
      if (channel && Array.isArray(event.data) && ["FRAME","SYNC","STATE"].includes(event.data[0])) {
        if (started) channel.send(event.data);
        return;
      }
      const packet = parsePacket(event.data, host);
      if (!packet || !allowed(packet, host)) return;
      if (packet[0] === "READY") {
        loaded = true;
        setStatus("Đang chờ người chơi còn lại tải game…");
        if(serverEnabled) return connectIfReady();
        if (peerReady) receive(packet);
      }
      send(packet);
    }
    // A postMessage can be delivered in the same batch as the next Flash
    // sample. Forward an edge synchronously on this same-origin frame only.
    const player = frame.current;
    const action = (event: Event) => {
      if (started) channel?.send(["ACTION", (event as CustomEvent).detail]);
    };
    const sample = (event: Event) => {
      const packet = (event as CustomEvent).detail;
      if (!started || !channel || !Array.isArray(packet) || !["FRAME","STATE","SYNC"].includes(packet[0])) return;
      event.preventDefault();
      channel.send(packet);
    };
    player?.addEventListener("fight-sample", sample);
    player?.addEventListener("fight-action", action);
    window.addEventListener("message", fromGame);
    const retry = setInterval(() => { if (!serverEnabled && loaded && !started) send(["READY"]); }, 750);
    if (runtime?.state) {
      runtime.state.receive = receive;
      for (const packet of runtime.state.incoming.splice(0)) receive(packet);
    }
    return () => {
      player?.removeEventListener("fight-sample", sample);
      player?.removeEventListener("fight-action", action);
      channel?.close();
      if (runtime?.state) delete runtime.state.receive;
      clearInterval(retry);
      window.removeEventListener("message", fromGame);
      runtime?.dispose();
    };
  }, [mode, players, playerId, sessionId, matchId, transport, serverEnabled]);
  const rules = normalizeMatch(rulesConfig);
  const query = new URLSearchParams({ mode, ...rules });
  if (serverEnabled && mode !== "local") query.set("server","1");
  return <FightScreen disconnected={disconnected} frame={frame} onExit={onExit} src={playerPage + "?" + query}
    summary={(rules.duration === "-1" ? "Vô hạn" : rules.duration + " giây") + " · Máu " + rules.health + "%"}
    hint={mode === "local" ? "Chọn SINGLE PLAY → SINGLE VS PEOPLE. P1 dùng WASD và J/K/L/U/I/O. P2 dùng phím mũi tên và NumPad 1–6 (bật Num Lock)." :
      status + " Bấm vào game, dùng WASD di chuyển, J chọn hoặc đánh, K nhảy, L lướt, U/I/O dùng kỹ năng."} />;
}
