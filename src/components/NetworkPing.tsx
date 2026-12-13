"use client";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { monitorPing } from "@/core/network/ping";
import type { Transport } from "@/core/network/transport";

export function NetworkPing({ transport, sessionId, matchId, host, peers }: { transport: Transport; sessionId: string; matchId: string; host: boolean; peers: readonly string[] }) {
  const [ping, setPing] = useState<number | null>(null);
  useEffect(() => monitorPing(transport, sessionId, matchId, host, peers, setPing), [transport, sessionId, matchId, host, peers]);
  const [fullscreen, setFullscreen] = useState<Element | null>(null);
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const badge = <span className="network-ping" data-quality={ping === null ? "unknown" : ping < 100 ? "good" : ping < 200 ? "fair" : "poor"} title={host ? "Độ trễ khứ hồi cao nhất tới người chơi trong phòng" : "Độ trễ khứ hồi tới chủ phòng"}>{host ? "Ping khách" : "Ping"}: <b>{ping === null ? "—" : `${ping} ms`}</b></span>;
  return fullscreen ? createPortal(badge, fullscreen) : badge;
}
