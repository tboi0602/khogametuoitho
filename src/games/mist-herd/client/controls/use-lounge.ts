"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RoomState } from "@/core/room/room";
import type { Transport } from "@/core/network/transport";
import {
  PROTOCOL_VERSION,
  parseProtocolMessage,
} from "@/core/protocol/messages";
import { lobbyAudio, readLobbyMuted } from "../audio/lobby-audio";
import { controls } from "./input";
import {
  idleLoungeInput,
  nearConsole,
  parseLoungeInput,
  spawnLoungeActor,
  stepLoungeActor,
  type LoungeInput,
  type LoungeActor,
} from "../../logic/lounge";
import { loungeCountdown } from "../../logic/lounge-countdown";
import { loungeScene } from "../rendering/lounge-scene";
import { sessionClock } from "../session-clock";

export type LoungeProps = {
  room: RoomState;
  playerId: string;
  host: boolean;
  transport: Transport | null;
  onChange: (value: unknown) => void;
  onStart: () => Promise<void>;
  onExit: () => void;
};
type Snapshot = { actors: LoungeActor[]; panel: boolean; seconds: number };
export function useLounge(props: LoungeProps) {
  const canvas = useRef<HTMLCanvasElement>(null),
    latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const [view, setView] = useState<Snapshot>({
    actors: [],
    panel: false,
    seconds: 0,
  });
  const [menu, setMenu] = useState(false),
    [free, setFree] = useState(true),
    [role, setRole] = useState<"deer" | "hunter">("deer"),
    [zoom, setZoom] = useState(2),
    [aiming, setAiming] = useState(false),
    [muted, setMuted] = useState(readLobbyMuted),
    [error, setError] = useState("");
  const api = useRef({
    resume: () => {},
    toggleMenu: () => {},
    toggleMute: () => {},
    interact: () => {},
    start: () => {},
    choose: (nextRole: "deer" | "hunter") => {
      setRole(nextRole);
    },
  });
  useEffect(() => {
    let state: Snapshot = { actors: [], panel: false, seconds: 0 },
      last = performance.now(),
      lastPaint = last,
      sent = 0,
      starting = false;
    let selected: "deer" | "hunter" = "deer",
      menuOpen = false,
      freeMouse = true,
      interact = false,
      start = false,
      lastAim = false,
      isMuted = readLobbyMuted();
    let pending = { ...idleLoungeInput };
    // Without WebGL 2 the renderer throws: keep the room running and say so,
    // instead of letting the whole page crash.
    let scene: ReturnType<typeof loungeScene> | undefined;
    let noGraphics: ReturnType<typeof setTimeout> | undefined;
    try {
      scene = loungeScene(canvas.current!, setError);
    } catch {
      noGraphics = setTimeout(
        () => setError("Cần bật WebGL 2 để chơi trên thiết bị này."),
        0,
      );
    }
    const audio = lobbyAudio(),
      keys = new Set<string>(),
      countdown = loungeCountdown();
    const input = controls(
      canvas.current!,
      keys,
      (isFree) => {
        freeMouse = isFree;
        setFree(isFree);
        if (!isFree) {
          menuOpen = false;
          setMenu(false);
          if (props.host) state.panel = false;
        }
      },
      setZoom,
    );
    api.current = {
      resume: () => {
        menuOpen = false;
        setMenu(false);
        input.lock();
      },
      toggleMenu: () => {
        if (menuOpen) {
          menuOpen = false;
          setMenu(false);
          input.lock();
        } else {
          if (props.host) state.panel = false;
          menuOpen = true;
          setMenu(true);
          input.unlock();
        }
      },
      toggleMute: () => {
        isMuted = !isMuted;
        setMuted(isMuted);
        audio?.mute(isMuted);
      },
      interact: () => {
        interact = true;
      },
      start: () => {
        start = true;
      },
      choose: (next) => {
        selected = next;
        setRole(next);
        keys.clear();
      },
    };
    const inputs = new Map<string, { input: LoungeInput; at: number }>();
    const packet = (type: "GAME_ACTION" | "GAME_STATE", payload: unknown) => ({
      type,
      protocol: PROTOCOL_VERSION,
      sessionId: latest.current.room.sessionId,
      matchId: "lounge",
      ...(type === "GAME_STATE" && { replaceable: true }),
      payload,
    });
    const stop = props.transport?.subscribe((raw) => {
      const m = parseProtocolMessage(raw);
      if (
        !m ||
        !("matchId" in m) ||
        m.matchId !== "lounge" ||
        m.sessionId !== latest.current.room.sessionId
      )
        return;
      if (props.host && m.type === "GAME_ACTION") {
        const sender = (raw as { senderId?: string }).senderId,
          parsed = parseLoungeInput(m.payload);
        if (
          parsed &&
          sender &&
          latest.current.room.members.some(
            (a) => a.id === sender && a.connected,
          )
        ) {
          const prev = inputs.get(sender)?.input;
          inputs.set(sender, {
            input: {
              ...parsed,
              dash: parsed.dash || !!prev?.dash,
              jump: parsed.jump || !!prev?.jump,
              call: parsed.call || !!prev?.call,
              use: parsed.use || !!prev?.use,
            },
            at: performance.now(),
          });
        }
      } else if (!props.host && m.type === "GAME_STATE") {
        const next = m.payload.view as Snapshot;
        if (
          Array.isArray(next?.actors) &&
          typeof next.panel === "boolean" &&
          Number.isFinite(next.seconds)
        ) {
          state = next;
          setView({ ...state, actors: [...state.actors] });
        }
      }
    });
    const frame = (now: number, paint: boolean) => {
      const p = latest.current,
        dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const look = input.update(dt, selected === "hunter"),
        raw = input.read(selected === "hunter", false);
      const blocked =
        menuOpen ||
        freeMouse ||
        (props.host && state.panel) ||
        countdown.active();
      const command: LoungeInput = {
        ...idleLoungeInput,
        ...(!blocked ? raw : {}),
        ...look,
        role: selected,
      };
      const nowAim = selected === "hunter" && !blocked && !!raw.aim;
      if (nowAim !== lastAim) {
        lastAim = nowAim;
        setAiming(nowAim);
      }
      if (raw.door && !menuOpen) interact = true;
      if (props.host) {
        state.actors = state.actors.filter((a) =>
          p.room.members.some((m) => m.id === a.id && m.connected),
        );
        p.room.members
          .filter((m) => m.connected)
          .forEach((m, i) => {
            if (!state.actors.some((a) => a.id === m.id))
              state.actors.push(spawnLoungeActor(m.id, i));
          });
        inputs.set(p.playerId, { input: command, at: now });
        for (const a of state.actors) {
          const incoming = inputs.get(a.id);
          const u =
            incoming && now - incoming.at < 500
              ? incoming.input
              : {
                  ...idleLoungeInput,
                  role: a.role,
                  yaw: a.yaw,
                  pitch: a.pitch,
                };
          if (countdown.active())
            stepLoungeActor(
              a,
              { ...idleLoungeInput, role: a.role, yaw: a.yaw, pitch: a.pitch },
              dt,
            );
          else stepLoungeActor(a, u, dt);
          u.dash = u.jump = u.call = false;
          if (a.role === "hunter") u.use = false;
        }
        const me = state.actors.find((a) => a.id === p.playerId);
        if (interact && me && nearConsole(me) && !countdown.active()) {
          state.panel = !state.panel;
          if (state.panel) {
            menuOpen = false;
            setMenu(false);
            input.unlock();
          } else input.lock();
        }
        if (start) {
          start = false;
          if (
            state.panel &&
            p.room.members.filter((m) => m.connected).length >=
              p.room.minPlayers &&
            !countdown.active()
          ) {
            countdown.begin(now);
            state.panel = false;
            input.lock();
          }
        }
        if (
          countdown.active() &&
          p.room.members.filter((m) => m.connected).length < p.room.minPlayers
        )
          countdown.cancel();
        state.seconds = countdown.remaining(now);
        if (countdown.finished(now) && !starting) {
          starting = true;
          void p
            .onStart()
            .catch(() =>
              setError(
                "Chưa bắt đầu được trận. Hãy thử lại tại máy điều khiển.",
              ),
            )
            .finally(() => {
              starting = false;
              countdown.cancel();
              state.seconds = 0;
            });
        }
      } else {
        pending = {
          ...command,
          jump: pending.jump || command.jump,
          dash: pending.dash || command.dash,
          call: pending.call || command.call,
          use: pending.use || command.use,
        };
      }
      interact = false;
      if (now - sent > 50) {
        sent = now;
        if (props.host) {
          props.transport?.send(
            packet("GAME_STATE", { seq: Math.floor(now), view: state }),
          );
          setView({ ...state, actors: state.actors.map((a) => ({ ...a })) });
        } else {
          props.transport?.send(packet("GAME_ACTION", pending));
          pending = {
            ...command,
            jump: false,
            dash: false,
            call: false,
            use: false,
          };
        }
      }
      if (paint) {
        const paintDt = Math.max(0, Math.min(0.2, (now - lastPaint) / 1000));
        lastPaint = now;
        scene?.draw(
          state.actors,
          p.room.members,
          p.playerId,
          look,
          now / 1000,
          paintDt,
          input.zoom,
        );
      }
    };
    const stopClock = sessionClock(frame);
    return () => {
      stopClock();
      stop?.();
      audio?.dispose();
      input.dispose();
      scene?.dispose();
      clearTimeout(noGraphics);
    };
  }, [props.transport, props.host]);
  return {
    canvas,
    view,
    menu,
    free,
    role,
    zoom,
    aiming,
    muted,
    error,
    resume: () => api.current.resume(),
    toggleMenu: () => api.current.toggleMenu(),
    toggleMute: () => api.current.toggleMute(),
    interact: () => api.current.interact(),
    start: () => api.current.start(),
    choose: (next: "hunter" | "deer") => api.current.choose(next),
  };
}
