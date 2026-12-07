"use client";
import { useEffect, useState } from "react";
import { monitorPing } from "@/core/network/ping";
import type { Transport } from "@/core/network/transport";

export function NetworkPing({ transport, sessionId, matchId, host, peers }: { transport: Transport; sessionId: string; matchId: string; host: boolean; peers: readonly string[] }) {
  const [ping, setPing] = useState<number | null>(null);
  useEffect(() => monitorPing(transport, sessionId, matchId, host, peers, setPing), [transport, sessionId, matchId, host, peers]);
  return <span className="network-ping" data-quality={ping === null ? "unknown" : ping < 100 ? "good" : ping < 200 ? "fair" : "poor"} title={host ? "Độ trễ khứ hồi cao nhất tới người chơi trong phòng" : "Độ trễ khứ hồi tới chủ phòng"}>{host ? "Ping khách" : "Ping"}: <b>{ping === null ? "—" : `${ping} ms`}</b></span>;
}
