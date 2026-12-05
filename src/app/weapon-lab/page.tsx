"use client";
import { useEffect, useRef, useState } from "react";
import { tankMazeRules } from "@/games/tank-maze/rules";
import { createMaze } from "@/games/tank-maze/maze";
import { keyboardInput } from "@/games/tank-maze/controls";
import { renderTankMaze } from "@/games/tank-maze/renderer";
import { TankAudio, detectSounds, soundSnapshot } from "@/games/tank-maze/audio";
import { WEAPONS, WEAPON_KINDS } from "@/games/tank-maze/weapons";
import type { TankMazeState, WeaponKind } from "@/games/tank-maze/types";

const players = [0, 1, 2].map((seat) => ({ id: `p${seat}`, name: `P${seat + 1}`, seat }));
function fresh(kind: WeaponKind, wall: boolean) {
  const state = tankMazeRules.create({ matchId: "manual-lab", players, settings: { seed: 42, roundSeconds: 90 }, random: Math.random });
  state.maze = createMaze(42, 8, 6); state.maze.walls = state.maze.walls.slice(0, 4);
  if (wall) state.maze.walls.push({ x: 280, y: 50, width: 5, height: 170 });
  Object.assign(state.tanks[0], { x: 100, y: 100, angle: 0, cooldown: 0 });
  Object.assign(state.tanks[1], { x: 440, y: 100, angle: Math.PI, cooldown: 0 });
  Object.assign(state.tanks[2], { x: 520, y: 380, angle: 0 });
  state.pickups = [{ id: 101, kind, x: 100, y: 100 }, { id: 102, kind, x: 440, y: 100 }];
  state.pickupTimer = 1000;
  return state;
}

export default function WeaponLab() {
  const [kind, setKind] = useState<WeaponKind>("laser");
  const [wall, setWall] = useState(false);
  const state = useRef<TankMazeState>(fresh("laser", false));
  const keys = useRef(new Set<string>());
  const active = useRef(false);
  const audio = useRef<TankAudio | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [lastKey, setLastKey] = useState("");
  const [status, setStatus] = useState("");
  const [events, setEvents] = useState<string[]>([]);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    state.current = fresh(kind, wall); active.current = false; keys.current.clear();
    let frame = 0; let previous = performance.now(); let accumulator = 0; let seq = 0; let count = 0;
    let snapshot = soundSnapshot(tankMazeRules.getPlayerView(state.current, "p0"));
    const sound = new TankAudio(); audio.current = sound;
    const down = (event: KeyboardEvent) => { setLastKey(`${event.code} / ${event.key}`); if (active.current) { event.preventDefault(); keys.current.add(event.code); } };
    const up = (event: KeyboardEvent) => keys.current.delete(event.code);
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    const tick = (now: number) => {
      const elapsed = Math.min(.1, (now - previous) / 1000); previous = now;
      const current = state.current;
      if (active.current) {
        accumulator += elapsed;
        while (accumulator >= 1 / 60 && current.phase === "playing") {
          tankMazeRules.apply(current, "p0", keyboardInput(keys.current, 0, ++seq, true), now);
          tankMazeRules.apply(current, "p1", keyboardInput(keys.current, 1, ++seq, true), now);
          tankMazeRules.step(current, 1 / 60, now); accumulator -= 1 / 60;
        }
      } else accumulator = 0;
      const view = tankMazeRules.getPlayerView(current, "p0");
      sound.observe(view, active.current);
      const next = soundSnapshot(view);
      const observed = detectSounds(snapshot, next); snapshot = next;
      if (observed.length) setEvents((old) => [...old, observed.join(" + ")].slice(-10));
      const context = canvas.current?.getContext("2d");
      if (context) renderTankMaze(context, view, 640, 480, active.current);
      if (++count % 6 === 0) setStatus(current.tanks.map((tank) => `${tank.name}: x=${tank.x.toFixed(0)} y=${tank.y.toFixed(0)} | ${tank.weapon ? WEAPONS[tank.weapon].name : "Đạn thường"} | ammo=${tank.ammo} | charge=${tank.charge.toFixed(1)} | ${tank.alive ? "Sống" : "Bị hạ"}`).join("\n") + `\nĐạn=${current.bullets.length}; tia=${current.lasers.length}; mìn=${current.mines.length}; nổ=${current.blasts.length}; phase=${current.phase}; original samples=${(sound as unknown as { samples: Map<string, unknown> }).samples.size}`);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); sound.close(); window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [kind, wall, version]);
  return <main style={{ padding: 20, background: "white", color: "#222", minHeight: "100vh" }}>
    <h1 style={{ fontSize: 24 }}>Kiểm tra local 8 vũ khí</h1>
    <p>P1: ESDF + Q · P2: Mũi tên + M. Đây là sân thử riêng, giữ kết quả khi vòng kết thúc.</p>
    <label>Vũ khí đang thử <select aria-label="Vũ khí đang thử" value={kind} onChange={(e) => { setKind(e.target.value as WeaponKind); setEvents([]); }}>{WEAPON_KINDS.map((key) => <option key={key} value={key}>{WEAPONS[key].name}</option>)}</select></label>
    <label style={{ margin: 16 }}><input type="checkbox" checked={wall} onChange={(e) => { setWall(e.target.checked); setEvents([]); }} /> Tường giữa hai xe</label>
    <button onClick={() => { setVersion((v) => v + 1); setEvents([]); }}>Làm lại</button>
    <button onClick={() => { active.current = true; audio.current?.unlock(); canvas.current?.focus(); }}>Vào phòng tập</button>
    <p>Last key: {lastKey}</p>
    <div>{[["Fire P1", "KeyQ"], ["Fire P2", "KeyM"], ["Drive P2", "ArrowUp"], ["Turn P2", "ArrowLeft"]].map(([label, key]) => <button key={key} onPointerDown={(e) => e.preventDefault()} onClick={() => { active.current = true; audio.current?.unlock(); canvas.current?.focus(); keys.current.add(key); setTimeout(() => keys.current.delete(key), key === "ArrowUp" ? 700 : 1400); }}>{label}</button>)}</div>
    <div style={{ display: "flex", gap: 20, marginTop: 12, flexWrap: "wrap" }}>
      <canvas width={640} height={480} ref={canvas} tabIndex={0} aria-label="Sân thử vũ khí" onFocus={() => { audio.current?.unlock(); active.current = true; }} onBlur={() => { active.current = false; keys.current.clear(); audio.current?.setActive(false); }} style={{ border: "1px solid #999", maxWidth: "100%" }} />
      <div><pre aria-label="Trạng thái thử" style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>{status}</pre><h2 style={{ fontSize: 18 }}>Sự kiện</h2><ol>{events.map((event, i) => <li key={i}>{event}</li>)}</ol></div>
    </div>
  </main>;
}
