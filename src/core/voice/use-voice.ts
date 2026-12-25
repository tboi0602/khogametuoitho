"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Transport } from "../network/transport";
import { silentVoice, VoiceRoom, type VoiceView } from "./voice-room";

/** Keeps one voice room alive across lobby, character select and matches. */
export function useVoice({ transport, sessionId, playerId, host, peers }: {
  transport: Transport | null; sessionId: string | undefined; playerId: string; host: boolean; peers: readonly string[];
}) {
  const room = useRef<VoiceRoom | null>(null);
  const [view, setView] = useState<VoiceView>(silentVoice);
  useEffect(() => {
    if (!transport || !sessionId || !playerId) return;
    const voice = new VoiceRoom({ transport, sessionId, playerId, host, onChange: setView });
    room.current = voice;
    return () => { voice.dispose(); room.current = null; setView(silentVoice); };
  }, [transport, sessionId, playerId, host]);
  useEffect(() => { room.current?.setPeers(peers); }, [transport, sessionId, playerId, host, peers]);
  const toggleMicrophone = useCallback(() => { void room.current?.toggleMicrophone(); }, []);
  const toggleMuted = useCallback((id: string) => room.current?.toggleMuted(id), []);
  return { view, toggleMicrophone, toggleMuted };
}
