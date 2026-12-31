"use client";
import { createContext, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, Copy, Play, Users } from "@phosphor-icons/react";
import type { PreparationProps } from "@/core/game/client";
import { arenas, type MapId } from "../../logic/mode";
import { claimAudioSession, playUi } from "../audio/engine";
import { AudioControls } from "./AudioControls";
import { ARENA_VISUALS, SelectedArenaContext } from "./arena-visuals";
import s from "./customizer.module.css";

type PreviewState = "loading" | "ready" | "failed";
type Step = "arena" | "character";
export const PreviewStatus = createContext<(state: PreviewState) => void>(() => {});

export default function Preparation({
  options,
  rules,
  room,
  playerId,
  inviteUrl,
  canStart,
  onStart,
  onExit,
}: PreparationProps) {
  const [step, setStep] = useState<Step>("arena");
  const [selectedMap, setSelectedMap] = useState<MapId>("sky-ruins");
  const [preview, setPreview] = useState<PreviewState>("loading");
  const [copy, setCopy] = useState("Mời bạn");
  const me = room?.members.find((m) => m.id === playerId);
  const canLaunch = !room || !!me?.host;
  const activeArena = arenas.find((a) => a.id === selectedMap) ?? arenas[0];
  const arenaVisual = ARENA_VISUALS[selectedMap];

  useEffect(() => {
    const session = claimAudioSession("lobby");
    return () => session.release();
  }, []);

  async function invite() {
    playUi("click");
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopy("Đã chép");
    } catch {
      setCopy("Dùng mã phòng");
    }
    window.setTimeout(() => setCopy("Mời bạn"), 1800);
  }

  const playersBlock = (
    <div className={s.players}>
      {room ? (
        <>
          <b>
            <Users weight="fill" /> {room.members.length}/{room.maxPlayers}
          </b>
          {room.members.map((m) => (
            <span key={m.id} title={m.name} data-connected={m.connected}>
              <CheckCircle weight="fill" />
              {m.name}
              {m.host ? " ★" : ""}
              {!m.connected && " (mất kết nối)"}
            </span>
          ))}
        </>
      ) : (
        <>
          <b>
            <Users weight="fill" /> Chơi đơn
          </b>
          <span data-connected={true}>
            <CheckCircle weight="fill" />
            {selectedMap === "old-school"
              ? "Bạn đi tìm các bạn Lật Đật"
              : selectedMap === "mango-orchard"
                ? "Bạn vs Hàng xóm máy"
                : selectedMap === "museum-heist"
                  ? "Bạn (Siêu Trộm) vs Cảnh sát & khách NPC"
                  : selectedMap === "bomb-tag"
                    ? "Bạn vs Máy (Truyền Bom)"
                    : "Bạn vs Hình nộm"}
          </span>
        </>
      )}
    </div>
  );

  return (
    <SelectedArenaContext.Provider value={setSelectedMap}>
      <main
        className={s.sky}
        data-step={step}
        style={
          step === "arena"
            ? {
                backgroundImage: `linear-gradient(180deg, rgba(16, 46, 78, 0.36) 0%, rgba(18, 48, 78, 0.56) 100%), url(${arenaVisual.image})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : undefined
        }
      >
        {/* Keep the room's rule subscription and previous arena while trying outfits. */}
        <div className={s.setupLayout} hidden={step !== "arena"}>
          <header className={s.top}>
            <button
              type="button"
              onClick={() => {
                playUi("click");
                onExit();
              }}
            >
              <ArrowLeft weight="bold" />
              {room ? "Rời phòng" : "Quay lại"}
            </button>
            <strong>{room ? "Lật Đật · SOLO" : "Lật Đật · Chơi đơn"}</strong>
            <div className={s.topActions}>
              {step === "arena" && <AudioControls />}
              {room && (
                <button type="button" onClick={invite}>
                  <Copy weight="bold" />
                  {room.code} · {copy}
                </button>
              )}
            </div>
          </header>

          <section className={s.setupCard}>
            {rules}
            <footer className={s.setupFooter}>
              {playersBlock}
              <button
                type="button"
                className={s.start}
                onClick={() => {
                  playUi("click");
                  setStep("character");
                }}
              >
                Tiếp tục · Chọn nhân vật
                <ArrowRight weight="bold" />
              </button>
            </footer>
          </section>
        </div>
        {step === "character" && (
          <div className={s.layout} data-preview={preview}>
            <header className={s.top}>
              <button
                type="button"
                onClick={() => {
                  playUi("click");
                  setStep("arena");
                }}
              >
                <ArrowLeft weight="bold" />
                Chế độ chơi
              </button>
              <strong>Chọn nhân vật</strong>
              <div className={s.topActions}>
                <AudioControls />
                {room ? (
                  <button type="button" onClick={invite}>
                    <Copy weight="bold" />
                    {room.code} · {copy}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playUi("click");
                      onExit();
                    }}
                  >
                    Thoát
                  </button>
                )}
              </div>
            </header>
            {preview === "loading" && (
              <p className={s.loading} role="status">
                Đang tải nhân vật và trang phục…
              </p>
            )}
            {preview === "failed" ? (
              <p className={s.loading} role="alert">
                Không thể hiển thị nhân vật. Hãy kiểm tra WebGL 2.
                <button type="button" onClick={() => setPreview("loading")}>
                  Thử lại
                </button>
              </p>
            ) : (
              <PreviewStatus.Provider value={setPreview}>{options}</PreviewStatus.Provider>
            )}
            <section className={`${s.bar} ${s.launchBar}`}>
              <button type="button" className={s.arenaChip} onClick={() => setStep("arena")}>
                <span className={s.arenaChipThumb} style={{ backgroundImage: `url(${arenaVisual.image})` }} />
                <span>
                  <small>
                    {selectedMap === "bomb-tag"
                      ? "Truyền Bom"
                      : selectedMap === "coal-express"
                        ? "Đua nạp than"
                        : selectedMap === "old-school"
                          ? "Trốn Tìm"
                          : selectedMap === "mango-orchard"
                            ? "Trộm Xoài"
                            : selectedMap === "museum-heist"
                              ? "Trộm Tranh"
                              : "Đấu sinh tồn"}
                  </small>
                  <b>{activeArena.name}</b>
                </span>
              </button>
              {playersBlock}
              <div className={s.actions}>
                {canLaunch && (
                  <button
                    type="button"
                    className={s.start}
                    disabled={!canStart || preview !== "ready"}
                    onClick={() => {
                      playUi("click");
                      onStart();
                    }}
                  >
                    <Play weight="fill" />
                    Bắt đầu chơi
                  </button>
                )}
                {room && !canStart && (
                  <small>
                    {room.members.length < room.minPlayers ? "Chờ thêm người chơi" : "Số người này chưa được mở"}
                  </small>
                )}
                {room && canStart && !me?.host && <small>Chờ chủ phòng bắt đầu</small>}
              </div>
            </section>
          </div>
        )}
      </main>
    </SelectedArenaContext.Provider>
  );
}
