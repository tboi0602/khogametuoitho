"use client";

import { useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { getRoomRtt } from "@/core/network/ping";
import { createFramePacer, fightRules, parsePacket, selectionGuard, type Packet } from "../logic/fight-relay";

import { normalizeMatch } from "../logic/match-settings";
import { serverChannel, serverEnabled } from "./server-channel";
import FightScreen from "./FightScreen";

const playerPage = "/games/bleach-vs-naruto/player/index.html";

export default function FightGame({ mode, players, playerId, sessionId, matchId, transport, rulesConfig, onExit }: GameViewProps<unknown>) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState("Đang tải game…");
  useEffect(() => {
    if (mode === "local") return;
    const host = mode === "host";
    const pace = createFramePacer();
    const acceptSelection = selectionGuard();
    function allowed(packet: Packet, fromHost: boolean) {
      if (packet[0] !== "SELECT" && packet[0] !== "CURSOR") return true;
      if (acceptSelection(packet, fromHost)) return true;
      if (packet[0] === "SELECT" && packet[1] === 3) {
        setStatus("Lựa chọn nhân vật không khớp. Hãy rời trận và vào lại phòng.");
      }
      return false;
    }
    let loaded = false;
    let peerReady = false;
    let started = false;
    const post = (packet: Packet) => frame.current?.contentWindow?.postMessage(packet, location.origin);
    let connected = !serverEnabled;
    const channel = serverEnabled ? serverChannel(sessionId,matchId,host,post,() => {
      connected = true;
      if (loaded) send(["READY"]);
      if (peerReady) receive(["READY"]);
    },setStatus) : null;
    function receive(packet: Packet) {
      if (channel && (packet[0] === "FRAME" || packet[0] === "SYNC")) return;
      if (packet[0] === "READY") {
        peerReady = true;
        if (connected && loaded && !started) {
          started = true;
          clearInterval(retry);
          send(["READY"]);
          post(["START"]);
          setStatus(host ? "Bạn là P1. Chọn đấu sĩ và trợ thủ của 1P, sau đó chọn bản đồ." : "Bạn là P2. Chọn đấu sĩ và trợ thủ của 2P. Chủ phòng chọn bản đồ.");
        }
      } else if (started && allowed(packet, !host)) post(host && transport ? pace(packet, getRoomRtt(transport)) : packet);
    }
    const runtime = createGameRuntime({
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
      if (!runtime.state) return runtime.dispatch(packet);
      runtime.state.outgoing = packet;
      runtime.publish();
      runtime.state.outgoing = null;
    }
    function fromGame(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== location.origin) return;
      if (channel && Array.isArray(event.data) && ["FRAME","SYNC","STATE"].includes(event.data[0])) {
        if (started) channel.send(event.data);
        return;
      }
      const packet = parsePacket(event.data, host);
      if (!packet || !allowed(packet, host)) return;
      if (packet[0] === "READY") {
        loaded = true;
        setStatus("Đang chờ người chơi còn lại tải game…");
        if (peerReady) receive(packet);
      }
      send(packet);
    }
    window.addEventListener("message", fromGame);
    const retry = setInterval(() => { if (connected && loaded && !started) send(["READY"]); }, 750);
    if (runtime.state) {
      runtime.state.receive = receive;
      for (const packet of runtime.state.incoming.splice(0)) receive(packet);
    }
    return () => {
      channel?.close();
      if (runtime.state) delete runtime.state.receive;
      clearInterval(retry);
      window.removeEventListener("message", fromGame);
      runtime.dispose();
    };
  }, [mode, players, playerId, sessionId, matchId, transport]);
  const rules = normalizeMatch(rulesConfig);
  const query = new URLSearchParams({ mode, ...rules });
  if (serverEnabled && mode !== "local") query.set("server","1");
  return <FightScreen frame={frame} onExit={onExit} src={playerPage + "?" + query}
    summary={(rules.duration === "-1" ? "Vô hạn" : rules.duration + " giây") + " · Máu " + rules.health + "%"}
    hint={mode === "local" ? "Chọn SINGLE PLAY → SINGLE VS PEOPLE. P1 dùng WASD và J/K/L/U/I/O. P2 dùng phím mũi tên và NumPad 1–6 (bật Num Lock)." :
      status + " Bấm vào game, dùng WASD di chuyển, J chọn hoặc đánh, K nhảy, L lướt, U/I/O dùng kỹ năng."} />;
}
