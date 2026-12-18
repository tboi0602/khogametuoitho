"use client";

import { useEffect, useRef, useState } from "react";
import { SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import type { GameOptionsProps } from "@/core/game/client";
import { lobbyAudio, readLobbyMuted } from "./audio/lobby-audio";

export default function Options({
  online,
  value,
  onChange,
}: GameOptionsProps<unknown>) {
  const [muted, setMuted] = useState(readLobbyMuted);
  const audioRef = useRef<ReturnType<typeof lobbyAudio>>(undefined);

  useEffect(() => {
    const audio = lobbyAudio();
    audioRef.current = audio;
    return () => {
      audio?.dispose();
      audioRef.current = undefined;
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioRef.current?.mute(next);
  };

  const soundButton = (
    <button
      type="button"
      className="button secondary"
      aria-pressed={!muted}
      onClick={toggleMute}
      style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }}
    >
      {muted ? (
        <SpeakerSlash size={18} aria-hidden="true" />
      ) : (
        <SpeakerHigh size={18} aria-hidden="true" />
      )}
      <span>{muted ? "Bật nhạc sảnh" : "Đang phát nhạc sảnh"}</span>
    </button>
  );

  if (online)
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <p style={{ margin: 0 }}>
          Hai người đổi vai sau mỗi ván. Từ ba người, thợ săn được bốc thăm mỗi
          ván.
        </p>
        <div>{soundButton}</div>
      </div>
    );

  return (
    <div className="button-row">
      {["hunter", "deer"].map((role) => (
        <button
          key={role}
          className={"button " + (value === role ? "primary" : "secondary")}
          aria-pressed={value === role}
          onClick={() => onChange(role)}
        >
          {role === "hunter" ? "Làm thợ săn" : "Làm hươu"}
        </button>
      ))}
      {soundButton}
    </div>
  );
}
