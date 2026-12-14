"use client";
import { refreshPolicy } from "@/core/release/client";
import { canPlay } from "@/core/release/policy";


import { useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createRenderQuality } from "@/core/game/render-quality";
import { usesPairServer } from "@/core/network/pair-runtime";
import { createGameRuntime } from "@/core/game/runtime";
import { height, viewHeight, viewWidth, weaponNames, width } from "../logic/arena";
import { getArena } from "../logic/arenas";
import { balancePercent } from "../logic/balance";
import type { World } from "../logic/model";
import { interactionHint } from "../logic/actions";
import { rules } from "../logic/rules";
import { normalize } from "../logic/settings";
import { kitFor, meleeFor } from "../logic/weapon-kit";
import { createCombatAudio } from "./audio/combat-audio";
import { connectInput, type Control } from "./controls/input";
import { drawWorld } from "./rendering/renderer";
import { createSmoothedView } from "./rendering/smooth-view";
import { createCamera, moveCamera, screenToWorld } from "./rendering/camera";
import { createPixelCombat } from "./rendering/effects/pixel-combat.js";
import styles from "./chaos.module.css";

const controls: [Control, string, string][] = [
  ["attack", "Bắn", "Bắn đạn"], ["special", "Kỹ năng", "Kỹ năng vũ khí"],
  ["use", "Nhặt", "Tương tác"], ["toss", "Ném", "Ném vũ khí"],
];

export default function ChaosGame({ mode: originalMode, players, playerId, sessionId, matchId, seed, transport,
  rulesConfig, onExit, onNextRound }: GameViewProps<null>) {
  const server = originalMode!=="local" && usesPairServer("chaos-world",players.length);
  const mode = server ? "guest" : originalMode;
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<ReturnType<typeof connectInput> | null>(null);
  const nextRound = useRef(onNextRound);
  const [world, setWorld] = useState<World | null>(null);
  const [stale, setStale] = useState(false);
  const [help, setHelp] = useState(false);
  const paused = useRef(false);
  const [pausedLocal, setPausedLocal] = useState(false);
  function pauseLocal(value: boolean) {
    controller.current?.clear();
    paused.current = value;
    setPausedLocal(value);
  }
  useEffect(() => {
    if (mode !== "local") return;
    const pause = () => pauseLocal(true);
    const hide = () => { if (document.hidden) pause(); };
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [mode]);
  useEffect(() => { nextRound.current = onNextRound; }, [onNextRound]);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    let dispatch = () => {};
    const audio = createCombatAudio();
    const camera = createCamera();
    const pixelCombat = createPixelCombat();
    const input = connectInput(surface, () => dispatch(), (x, y) => screenToWorld(camera, x, y));
    window.addEventListener("pointerdown", audio.unlock);
    window.addEventListener("keydown", audio.unlock);
    controller.current = input;
    let latest: World | undefined;
    let showedResult = false;
    let rematchPending = false;
    let stopped = false;
    let localRound = 1;
    let hudAt = 0;
    const settings = normalize(rulesConfig);
    let randomState = seed >>> 0;
    const random = () => {
      randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
      return randomState / 4294967296;
    };
    const runtime = createGameRuntime({
      group:{game:"chaos-world",settings:rulesConfig},
      replaceable: true, publicView: true, onStale: setStale, mode, players, playerId, sessionId, matchId, transport, rules, settings, random,
      onView(view) {
        latest = view;
        audio.update(view.flashes);
        const now = performance.now();
        if (now >= hudAt || view.ended !== showedResult) {
          hudAt = now + 75;
          showedResult = view.ended;
          setWorld({ ...view });
        }
      },
    });
    let lastSent: ReturnType<typeof input.read> | undefined;
    let sentAt = -Infinity;
    dispatch = () => {
      if (paused.current) return;
      const mine = latest?.fighters.find(fighter => fighter.player.id === playerId);
      const next = input.read(mine?.x ?? width / 2, mine?.y ?? height / 2);
      if (mode === "guest") {
        const now = performance.now();
        // Keep held controls fresh well inside the 650 ms authority timeout.
        if (lastSent && now - sentAt < 200 && lastSent.move === next.move && lastSent.aimX === next.aimX &&
            lastSent.aimY === next.aimY && lastSent.jump === next.jump && lastSent.brace === next.brace &&
            lastSent.attack === next.attack && lastSent.special === next.special &&
            lastSent.use === next.use && lastSent.toss === next.toss) return;
        lastSent = next;
        sentAt = now;
      }
      runtime.dispatch(next);
    };
    const bridge = window as Window & { __OHMYGAME_PLAYTEST__?: { snapshot(): unknown; step?(ms: number): void } };
    const playtest = process.env.NODE_ENV !== "production";
    const snapshot = () => latest && ({
      matchId: latest.matchId,
      arenaId: latest.arenaId,
      ended: latest.ended,
      winner: latest.winner,
      rematchIn: latest.rematchIn,
      time: latest.time,
      camera: { ...camera },
      fighters: latest.fighters.map(({ player, x, y, hp, weapon, skillCooldown, grounded, input: { brace }, lean }) =>
        ({ id: player.id, x, y, hp, weapon, skillCooldown, grounded, brace, lean })),
      items: latest.items.map(({ id, weapon, x, y, thrown }) => ({ id, weapon, x, y, thrown })),
      projectiles: latest.projectiles.map(({ id, x, y, vx, vy }) => ({ id, x, y, vx, vy })),
      effects: latest.flashes.map(({ kind, strong, damage, x, y, impact }) => ({ kind, strong, damage, x, y, impact })),
    });
    let last = performance.now();
    let manual = false;
    let lag = 0;
    let inputAt = 0;
    let publishAt = last;
    let frame: number;
    const smoothView = createSmoothedView();
    const advanceRound = async () => {
      const current = runtime.state;
      if (!current?.ended || current.rematchIn > 0 || rematchPending || current.rematchBlocked) return;
      rematchPending = true;
      if (mode === "local") {
        const latestPolicy = await refreshPolicy();
        if (stopped) return;
        if (!canPlay(latestPolicy, "chaos-world", "local-1")) {
          current.rematchBlocked = true;
          return;
        }
        const next = rules.create({ matchId: `${matchId}:${++localRound}`, players, settings, random });
        // The local renderer and audio stay mounted, so effect IDs must stay unique.
        next.nextEffect = current.nextEffect;
        Object.assign(current, next);
        rematchPending = false;
        hudAt = 0;
        runtime.publish();
      } else if (mode === "host") {
        // Keep the room in "playing" so the shared in-place rematch can launch.
        if (!await nextRound.current?.() && !stopped) {
          current.rematchBlocked = true;
          hudAt = 0;
          runtime.publish();
        }
      }
    };
    const tick = () => {
      if (manual) return;
      if (paused.current) {
        last = performance.now();
        return;
      }
      const now = performance.now();
      if (mode === "guest") {
        dispatch();
        return;
      }
      const elapsed = Math.min((now - last) / 1000, 0.08);
      lag += elapsed;
      last = now;
      if (now >= inputAt) {
        inputAt = now + 16;
        dispatch();
      }
      while (lag >= 1 / 60) {
        runtime.step(1 / 60, now);
        lag -= 1 / 60;
      }
      if (now >= publishAt) {
        publishAt = now + (mode === "host" ? 50 : 60);
        runtime.publish();
      }
      advanceRound();
    };
    if (playtest) bridge.__OHMYGAME_PLAYTEST__ = {
      snapshot,
      ...(mode === "local" && { step(ms: number) {
        manual = true;
        const now = performance.now();
        const steps = Math.round(Math.min(Math.max(ms, 0), 2000) * 60 / 1000);
        for (let index = 0; index < steps; index++) runtime.step(1 / 60, now + index * 1000 / 60);
        hudAt = 0;
        runtime.publish();
        advanceRound();
      } }),
    };
    const quality = createRenderQuality();
    let scale = 0;
    let lastPaint = last;
    const paint = (now: number) => {
      const scene = runtime.state ?? latest;
      const elapsed = Math.min((now - lastPaint) / 1000, 0.08);
      lastPaint = now;
      if (scene) {
        const target = quality(now);
        if (target !== scale) {
          scale = target;
          surface.width = Math.round(viewWidth * scale);
          surface.height = Math.round(viewHeight * scale);
          surface.getContext("2d")?.setTransform(surface.width / viewWidth, 0, 0, surface.height / viewHeight, 0, 0);
        }
        const view = mode === "guest" ? smoothView(scene, elapsed) : scene;
        moveCamera(camera, view, playerId, elapsed);
        surface.style.backgroundPosition = `${50 + (camera.x / width - 0.5) * 44}% center`;
        drawWorld(surface, view, playerId, camera, pixelCombat);
      }
      frame = requestAnimationFrame(paint);
    };
    const timer = window.setInterval(tick, mode === "guest" ? 33 : 1000 / 60);
    frame = requestAnimationFrame(paint);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      cancelAnimationFrame(frame);
      runtime.dispose();
      input.dispose();
      window.removeEventListener("pointerdown", audio.unlock);
      window.removeEventListener("keydown", audio.unlock);
      audio.dispose();
      if (playtest && bridge.__OHMYGAME_PLAYTEST__?.snapshot === snapshot) delete bridge.__OHMYGAME_PLAYTEST__;
      controller.current = null;
    };
  }, [mode, players, playerId, sessionId, matchId, seed, transport, rulesConfig]);

  const mine = world?.fighters.find(fighter => fighter.player.id === playerId);
  const winner = world?.fighters.find(fighter => fighter.player.id === world.winner);
  const alive = world?.fighters.filter(fighter => fighter.hp > 0).length ?? 0;
  const seconds = Math.ceil(world?.time ?? 0);
  const kit = kitFor(mine?.weapon ?? null);
  const melee = meleeFor(mine?.weapon ?? null);
  const hp = Math.ceil(mine?.hp ?? 0);
  const skill = mine?.skillCooldown ?? 0;
  const balance = mine ? balancePercent(mine) : 100;
  const hint = mine && world ? interactionHint(world, mine) : null;
  useEffect(()=>{
    if(!server || originalMode!=="host" || !world?.ended)return;
    const timer=window.setTimeout(()=>{void nextRound.current?.();},5000);
    return ()=>window.clearTimeout(timer);
  },[server,originalMode,world?.ended,matchId]);
  const countdown = Math.ceil(world?.rematchIn ?? 0);

  return <section className={styles.shell} aria-label="STICKMAN: CHAOS WORLD">
    {stale && <div className="snapshot-warning" role="status">Đang chờ dữ liệu từ chủ phòng…</div>}
    <header className={styles.header}>
      <div className={styles.title}><b>STICKMAN<span> / </span>CHAOS WORLD</b>
        <small>{world ? getArena(world.arenaId).name.toLocaleUpperCase("vi") : "ĐẤU TRƯỜNG"}</small>
      </div>
      <div className={styles.clock}><strong>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong><small>{alive} còn trụ</small></div>
      <div className={styles.actions}>
        <button type="button" aria-expanded={help} onClick={() => {
          if (mode === "local") pauseLocal(!pausedLocal);
          else controller.current?.clear();
          setHelp(!pausedLocal && !help);
        }}>{pausedLocal ? "Tiếp tục" : "Điều khiển"}</button>
        <button type="button" onClick={onExit}>Thoát</button>
      </div>
    </header>
    <div className={styles.arena}>
      <canvas ref={canvas} width={viewWidth} height={viewHeight} aria-label="Đấu trường Công trường" />
      {hint && <div className={styles.prompt}><kbd className={styles.mouseHint}>Cuộn lên</kbd> {hint}</div>}
      {pausedLocal && !help && <div className={styles.roundNotice}><strong role="status">Đã tạm dừng</strong></div>}
      {help && <aside className={styles.help}>
        <strong>{pausedLocal ? "Đã tạm dừng · Điều khiển" : "Điều khiển"}</strong>
        <p>Rê con trỏ sang hai bên để chạy và ngắm. Càng xa nhân vật, lực chạy càng mạnh.</p>
        <p>Đưa con trỏ lên cao để nhảy, hạ xuống rồi đưa lên lần nữa để nhảy tiếp. Chĩa xuống sát dưới chân để ghìm trụ.</p>
        <p>Cận chiến và tay không: vung chuột để chạm trúng. Vung nhanh hoặc trúng đầu gây đau hơn. Tầm xa: bấm trái để bắn, đạn cần thời gian bay và rơi theo trọng lực.</p>
        <p>Bấm phải để dùng kỹ năng duy nhất. Cuộn lên để nhặt, túm hoặc bật cần cẩu. Cuộn xuống để ném.</p>
        <p>Trên màn hình cảm ứng, kéo trên đấu trường để lái và dùng các nút bên dưới để chiến đấu.</p>
      </aside>}
      {world?.ended && <div className={styles.roundNotice}>
        <strong role="status">{winner ? (winner.player.id === playerId ? "Bạn thắng!" : winner.player.name + " thắng!") : "Hòa!"}</strong>
        <small>{server ? "Chờ chủ phòng mở ván tiếp theo" : world.rematchBlocked ? "Chưa thể mở ván mới" : countdown > 0 ? `Ván mới sau ${countdown}s` : "Đang vào ván mới…"}</small>
      </div>}
      {!world && <div className={styles.loading} role="status">Đang đồng bộ đấu trường…</div>}
    </div>
    <footer className={styles.footer}>
      <div className={styles.health}>
        <div><small>{hp ? "MÁU" : "K.O."}</small><b>{hp}/100</b></div>
        <meter aria-label="Máu của bạn" min={0} max={100} low={31} value={hp} />
        {!!hp && <div className={styles.balance}><small>{mine?.stagger ? "LOẠNG CHOẠNG" : mine?.input.brace && mine.grounded ? "ĐANG GHÌM" : "THĂNG BẰNG"}</small>
          <meter aria-label="Thăng bằng" min={0} max={100} low={45} value={balance} />
        </div>}
      </div>
      <div className={styles.weaponInfo}>
        <small>{mine && !mine.hp ? (world?.settings.ghost === "on" ? "MA · " + Math.floor(mine.energy) + "% năng lượng" : "Đã bị loại") : mine?.weapon ? weaponNames[mine.weapon] : "Tay không"}</small>
        {!!hp && <div><kbd>{melee ? "Vung chuột" : "Bấm trái"}</kbd> {kit.primary} <span className={styles.divider}>·</span> <kbd>Kỹ năng</kbd> {kit.skill} <b className={skill > 0 ? styles.cooling : styles.ready}>{skill > 0 ? skill.toFixed(1) + "s" : "Sẵn sàng"}</b></div>}
      </div>
    </footer>
    <div className={styles.touch} aria-label="Điều khiển cảm ứng">
      {controls.filter(([control]) => control !== "attack" || !melee).map(([control, label, description]) => <button key={control} type="button" aria-label={description}
        onPointerDown={event => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          controller.current?.hold(event.pointerId, control);
        }}>{label}</button>)}
    </div>
  </section>;
}
