"use client";
import { useEffect, useRef, useState } from "react";
import type { GameLoungeProps } from "@/core/game/client";
import {
  PROTOCOL_VERSION,
  parseProtocolMessage,
} from "@/core/protocol/messages";
import { rules, type View } from "../../logic/rules";
import { lobbySeats, nearbyStation, moveInLobby } from "../../logic/lobby";
import { schema, settings } from "../../logic/settings";
import { paintReceiver } from "../painting/paint-channel";
import { stage } from "../rendering/renderer";
import { controls, type Status } from "../controls/input";
import PaintPanel from "./PaintPanel";
import PoseWheel from "./PoseWheel";
import { GameDialog, KeyGuide, MenuTrigger } from "./GameDialog";
import { QualityPicker } from "./QualityPicker";
import {
  qualityPreference,
  saveQualityMode,
  type QualityMode,
  type QualityTier,
} from "../rendering/quality/tiers";
import chrome from "./game-dialog.module.css";
import { mapInfo } from "../../logic/maps/catalog";
import RulesEditor from "./RulesEditor";
import RoomRoster from "./RoomRoster";
import { LoungeMap } from "./LoungeMap";
import styles from "../game.module.css";

export default function Lounge(props: GameLoungeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const brushRing = useRef<HTMLSpanElement>(null);
  const latest = useRef(props);
  const [panel, setPanel] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(true);
  const toggleRoster = () => setRosterOpen((open) => !open);
  const [menu, setMenu] = useState(false);
  const [near, setNear] = useState<ReturnType<typeof nearbyStation>>(null);
  const [ui, setUi] = useState<Status | null>(null);
  const [pose, setPose] = useState(0);
  const [qualityMode, setQualityMode] = useState<QualityMode>(qualityPreference);
  const [qualityTier, setQualityTier] = useState<QualityTier>("medium");
  const stageRef = useRef<ReturnType<typeof stage> | null>(null);
  const control = useRef<ReturnType<typeof controls> | null>(null);
  useEffect(() => {
    control.current?.suspend(panel || menu);
  }, [panel, menu]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "KeyE" && near && !menu && !ui?.painting) {
        e.preventDefault();
        if (near === "paint") control.current?.command("paint");
        else setPanel((v) => !v);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [near, menu, ui?.painting]);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    const initial = latest.current;
    const state = rules.create({
      players: initial.room.members,
      settings: { ...settings(initial.room.rulesConfig), round: 0 },
      random: Math.random,
      matchId: "paint-lounge",
    });
    const scene = stage(
      canvas.current!,
      settings(initial.room.rulesConfig).map,
      true,
    );
    stageRef.current = scene;
    setQualityTier(scene.qualityTier());
    const ring = brushRing.current;
    let view: View = rules.getPlayerView(state, initial.playerId);
    const loungeAction = (type?: string) =>
      type === "move" ||
      type === "paint" ||
      type === "paintPart" ||
      type === "stance" ||
      type === "pose" ||
      type === "rotate" ||
      type === "face";
    const input = controls(
      canvas.current!,
      initial.playerId,
      scene,
      (action) => {
        if (!loungeAction(action.type)) return;
        if (initial.host)
          rules.apply(state, initial.playerId, action, performance.now());
        else
          initial.transport?.send({
            type: "GAME_ACTION",
            protocol: PROTOCOL_VERSION,
            sessionId: initial.room.sessionId,
            matchId: "paint-lounge",
            payload: action,
          });
      },
    );
    const unsubscribe = initial.transport?.subscribe((raw) => {
      const message = parseProtocolMessage(raw);
      if (
        !message ||
        !("matchId" in message) ||
        message.matchId !== "paint-lounge" ||
        message.sessionId !== initial.room.sessionId
      )
        return;
      if (initial.host && message.type === "GAME_ACTION") {
        const sender = (raw as { senderId?: string }).senderId;
        const action = rules.parseAction(message.payload);
        if (
          sender &&
          (loungeAction(action?.type) || action?.type === "received") &&
          latest.current.room.members.some(
            (m) => m.id === sender && m.connected,
          )
        )
          rules.apply(state, sender, action, performance.now());
      } else if (!initial.host && message.type === "GAME_STATE") {
        const next = message.payload.view as View;
        if (next?.phase === "lobby" && Array.isArray(next.lobby)) view = next;
      }
    });
    control.current = input;
    let raf = 0,
      previous = performance.now(),
      sent = 0,
      lastPoseMenu = false,
      lastPainting = false;
    const receiver = paintReceiver();
    const skins = receiver.skins;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      if (initial.host) {
        state.players = latest.current.room.members.filter((m) => m.connected);
        const old = new Map(state.lobby.map((p) => [p.id, p]));
        state.lobby = lobbySeats(state.players).map((p) => old.get(p.id) ?? p);
        for (const actor of state.lobby)
          moveInLobby(actor, state.motion.get(actor.id), dt, state.lobby);
        view = rules.getPlayerView(state, initial.playerId);
      }
      input.update(view);
      if (input.ink.seq) skins.set(initial.playerId, input.ink.skin);
      const instant = input.status();
      if (
        instant.poseMenu !== lastPoseMenu ||
        instant.painting !== lastPainting
      ) {
        lastPoseMenu = instant.poseMenu;
        lastPainting = instant.painting;
        setUi(instant);
      }
      if (now - sent > (instant.poseMenu ? 24 : 50)) {
        sent = now;
        input.poll(now);
        const me = view.lobby.find((p) => p.id === initial.playerId);
        setNear(me ? nearbyStation(me) : null);
        setPose(me?.pose ?? 0);
        const status = input.status();
        setUi((old) =>
          old?.painting ||
          status.painting ||
          old?.poseMenu ||
          status.poseMenu
            ? status
            : old,
        );
        const envelope = {
          protocol: PROTOCOL_VERSION,
          sessionId: initial.room.sessionId,
          matchId: "paint-lounge",
        };
        const ack = view.preview
          ? receiver.receive(view.preview)
          : receiver.recover(view.lobby);
        if (ack) {
          if (initial.host) rules.apply(state, initial.playerId, ack, now);
          else
            initial.transport?.send({
              ...envelope,
              type: "GAME_ACTION",
              payload: ack,
            });
        }
        if (initial.host)
          for (const player of state.players) {
            if (player.id === initial.playerId) continue;
            initial.transport?.sendTo?.(player.id, {
              ...envelope,
              type: "GAME_STATE",
              replaceable: true,
              payload: {
                seq: Math.floor(now),
                view: rules.getPlayerView(state, player.id),
              },
            });
          }
      }
      scene.draw(view, initial.playerId, skins, input.look);
      input.footsteps(view);
      if (ring) {
        const preview = input.brushPreview();
        if (preview) {
          ring.style.width = preview.diameter + "px";
          ring.style.transform =
            "translate3d(" +
            preview.x +
            "px," +
            preview.y +
            "px,0) translate(-50%,-50%)";
          ring.hidden = false;
        } else if (!ring.hidden) {
          ring.hidden = true;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      control.current = null;
      cancelAnimationFrame(raf);
      unsubscribe?.();
      if (ring) ring.hidden = true;
      input.dispose();
      scene.dispose();
    };
  }, [props.transport, props.host, props.playerId]);
  const config = settings(props.room.rulesConfig);
  const connected = props.room.members.filter((p) => p.connected);
  const missing = Math.max(0, props.room.minPlayers - connected.length);
  async function start() {
    if (!props.host || missing || starting) return;
    setStarting(true);
    setError("");
    try {
      await props.onStart();
    } catch {
      setError("Chưa bắt đầu được trận. Hãy thử lại.");
      setStarting(false);
    }
  }
  return (
    <main className={styles.game}>
      <canvas ref={canvas} aria-label="Sảnh chọn vai Trốn tìm" />
      <span
        ref={brushRing}
        className={styles.brushRing}
        aria-hidden="true"
        hidden
      />
      <div hidden={panel || menu || ui?.painting}>
        <RoomRoster
          open={rosterOpen}
          onToggle={toggleRoster}
          players={connected}
          id={props.playerId}
          room={props.room.code}
          capacity={props.room.maxPlayers}
          map={mapInfo(config.map).label}
        />
        <MenuTrigger open={() => setMenu(true)} />
        <LoungeMap
          config={config}
          host={props.host}
          missing={missing}
          starting={starting}
          error={error}
          configure={() => setPanel(true)}
          paint={() => control.current?.command("paint")}
          start={start}
        />
        {near && (
          <button
            className={chrome.interact}
            onClick={() =>
              near === "paint"
                ? control.current?.command("paint")
                : setPanel(true)
            }
          >
            <kbd>E</kbd> {near === "paint" ? "Tô nhân vật" : "Mở máy trạm"}
          </button>
        )}
      </div>
      {ui?.painting && !panel && !menu && (
        <PaintPanel
          ui={ui}
          pose={pose}
          saved={ui.saved}
          command={(k, n) => {
            control.current?.command(k, n);
            if (control.current) setUi(control.current.status());
          }}
        />
      )}
      {ui?.poseMenu && !panel && !menu && (
        <PoseWheel page={ui.page} selection={ui.selection} />
      )}
      {menu && (
        <GameDialog
          caption={`Phòng ${props.room.code} · Sảnh chờ`}
          title="Điều khiển trong sảnh"
          close={() => setMenu(false)}
          actions={
            <>
              <button onClick={props.onExit}>Rời phòng</button>
              <button onClick={() => setMenu(false)}>Tiếp tục</button>
            </>
          }
        >
          <KeyGuide
            rows={[
              ["W A S D", "Di chuyển"],
              ["Shift", "Chạy nhanh"],
              ["Chuột", "Xoay góc nhìn"],
              ["F", "Mở hộp màu để tập tô"],
              ["R", "Giữ để chọn tư thế"],
              ["E", "Mở máy trạm khi đứng gần"],
              ["Ctrl", "Hiện hoặc ẩn chuột"],
            ]}
          />
          <QualityPicker
            mode={qualityMode}
            activeTier={qualityTier}
            onChange={(m) => {
              setQualityMode(m);
              saveQualityMode(m);
              void stageRef.current?.setQuality(m).then((next) => {
                setQualityTier(next);
              });
            }}
          />
          <div className={chrome.tools}>
            <button aria-pressed={rosterOpen} onClick={toggleRoster}>
              {rosterOpen ? "Thu gọn" : "Hiện"} danh sách người chơi
            </button>
            <button onClick={() => control.current?.command("mute")}>
              Bật / tắt âm thanh
            </button>
          </div>
        </GameDialog>
      )}
      {panel && (
        <GameDialog
          caption={`Máy trạm · Phòng ${props.room.code}`}
          title="Cài đặt trận"
          close={() => setPanel(false)}
          actions={
            <>
              <button onClick={() => setPanel(false)}>Đóng máy trạm</button>
              {props.host && (
                <button disabled={starting || missing > 0} onClick={start}>
                  {starting ? "Đang bắt đầu…" : "Bắt đầu chọn vai"}
                </button>
              )}
            </>
          }
        >
          <RulesEditor
            schema={schema}
            value={config}
            readOnly={!props.host || starting}
            onChange={props.onChange}
          />
          <p>
            {props.host
              ? `Cần ít nhất ${props.room.minPlayers} người để bắt đầu trận.`
              : "Chủ phòng đang chọn bản đồ và luật chơi."}
          </p>
          {error && <p role="alert">{error}</p>}
        </GameDialog>
      )}
    </main>
  );
}
