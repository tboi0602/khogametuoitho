"use client";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { monitorPing } from "@/core/network/ping";
import { QUEUE_LIMIT, type LinkHealth, type Transport } from "@/core/network/transport";

export function NetworkPing({ transport, sessionId, matchId, host, peers }: { transport: Transport; sessionId: string; matchId: string; host: boolean; peers: readonly string[] }) {
  const [serverPing, setServerPing] = useState<number | null>(null);
  useEffect(() => {
    const update = (event: Event) => setServerPing((event as CustomEvent<number | null>).detail);
    window.addEventListener("fight-rtt",update);
    return () => window.removeEventListener("fight-rtt",update);
  }, []);
  const [ping, setPing] = useState<number | null>(null);
  const [health, setHealth] = useState<(LinkHealth & { jitter: number | null }) | null>(null);
  useEffect(() => {
    let version = 0;
    let lastCheck = -Infinity;
    let previous = "";
    const stop = monitorPing(transport, sessionId, matchId, host, peers, ms => {
      setPing(ms);
      if (ms === null) {
        version++;
        previous = "";
        setHealth(null);
      }
    }, (peer, jitter) => {
      if (!transport.health || (peer === previous && performance.now() - lastCheck < 1500)) return;
      previous = peer;
      lastCheck = performance.now();
      const current = ++version;
      void transport.health(peer).then(info => {
        if (version === current) setHealth(info ? { ...info, jitter } : null);
      }).catch(() => { if (version === current) setHealth(null); });
    });
    return () => { version++; stop(); };
  }, [transport, sessionId, matchId, host, peers]);
  const [fullscreen, setFullscreen] = useState<Element | null>(null);
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const badge = serverPing !== null ? <span className="network-ping"
    data-quality={serverPing < 100 ? "good" : serverPing < 200 ? "fair" : "poor"}
    title="Độ trễ khứ hồi tới máy chủ trận đấu">Ping server: <b>{serverPing} ms</b></span> : <span className="network-ping" data-quality={ping === null ? "unknown" : ping < 100 ? "good" : ping < 200 ? "fair" : "poor"} title={(host ? "Ping cao nhất tới người chơi trong phòng" : "Ping tới chủ phòng") +
      ". P2P kết nối trực tiếp, TURN qua máy chủ trung gian. Δ là dao động ping gần đây."}>{host ? "Ping khách" : "Ping"}: <b>{ping === null ? "—" : `${ping} ms`}</b>
    {health?.route && <span> · {health.route === "P2P" ? "P2P trực tiếp" : "TURN relay"}</span>}
    {health && health.jitter !== null && <span> · Δ {health.jitter} ms</span>}
    {health && health.queued > QUEUE_LIMIT && <span> · Nghẽn {Math.ceil(health.queued / 1024)} KB</span>}
  </span>;
  return fullscreen ? createPortal(badge, fullscreen) : badge;
}
