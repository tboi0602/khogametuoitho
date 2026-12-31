"use client";
import { useContext, useEffect, useRef } from "react";
import * as T from "three";
import { createLineup, type PreviewPlayer } from "./preview-lineup";
import type { DollMesh } from "../rendering/characters/doll/doll-mesh";
import { loadFestivalPortraits, previewPortraits } from "./preview-portraits";
import { PreviewStatus } from "./Preparation";
import { buildLighting } from "../rendering/lighting";
import { loadDollMesh } from "../rendering/assets/models";
import styles from "./customizer.module.css";

function startPreview(
  canvas: HTMLCanvasElement,
  mesh: DollMesh,
  atlas: HTMLImageElement | undefined,
  ready: (urls: string[]) => void,
  fail: (error: unknown) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene();
  // Same daylight as in the match, without shadows.
  const lighting = buildLighting(renderer, scene, { shadows: false });
  lighting.follow(0, 1, 0);
  const fill = new T.DirectionalLight(0xfff5ec, 1.55);
  fill.position.set(-1.6, 2.8, 5);
  scene.add(fill);
  const rim = new T.DirectionalLight(0xeef6ff, 0.55);
  rim.position.set(2.8, 3.2, -3.5);
  scene.add(rim);
  const lineup = createLineup(scene, mesh);
  let players: PreviewPlayer[] = [];
  let cards: string[] | undefined;
  let shown = false;
  let stopped = false;
  let pointer: number | null = null,
    lastX = 0;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    lastX = e.clientX;
  };
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId) return;
    lineup.rotate((e.clientX - lastX) * 0.018);
    lastX = e.clientX;
  };
  canvas.onlostpointercapture = () => {
    pointer = null;
  };
  canvas.ondblclick = lineup.reset;
  canvas.onkeydown = (e) => {
    if (e.key === "Home") lineup.reset();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      lineup.rotate(e.key === "ArrowRight" ? 0.3 : -0.3);
    }
  };
  let raf = 0;
  let last = performance.now();
  const frame = (now: number) => {
    if (stopped) return;
    try {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { clientWidth: w, clientHeight: h } = canvas;
      if (w && h) {
        const ratio = renderer.getPixelRatio();
        if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
          renderer.setSize(w, h, false);
        }
        lineup.draw(renderer, canvas, now, dt);
        if (!shown && cards) {
          if (renderer.getContext().isContextLost()) throw new Error("WebGL context lost");
          shown = true;
          ready(cards);
        }
      }
      raf = requestAnimationFrame(frame);
    } catch (error) {
      fail(error);
    }
  };
  // Preset capture uses the same canvas. Finish it before drawing any players.
  async function prepare() {
    const urls = await previewPortraits(renderer, scene, mesh, atlas);
    if (stopped) return;
    cards = urls;
    lineup.sync(players);
    raf = requestAnimationFrame(frame);
  }
  void prepare().catch(fail);
  return {
    sync(next: PreviewPlayer[]) {
      players = next;
      if (cards) lineup.sync(next);
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onlostpointercapture =
        canvas.ondblclick =
        canvas.onkeydown =
          null;
      lineup.sync([]);
      lighting.dispose();
      renderer.dispose();
    },
  };
}

export default function DollPreview({
  players,
  portraits,
}: {
  players: PreviewPlayer[];
  portraits: (urls: string[]) => void;
}) {
  const report = useContext(PreviewStatus);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const preview = useRef<ReturnType<typeof startPreview> | null>(null);
  const roster = useRef(players);

  useEffect(() => {
    roster.current = players;
    preview.current?.sync(players);
  }, [players]);

  useEffect(() => {
    let disposed = false;
    function fail(error: unknown) {
      if (disposed) return;
      console.error("Lật Đật: không thể dựng phòng thay đồ.", error);
      report("failed");
    }
    void Promise.all([loadDollMesh(), loadFestivalPortraits()])
      .then(([mesh, atlas]) => {
        if (disposed || !canvasRef.current) return;
        preview.current = startPreview(
          canvasRef.current,
          mesh,
          atlas,
          (urls) => {
            if (disposed) return;
            portraits(urls);
            report("ready");
          },
          fail,
        );
        preview.current.sync(roster.current);
      })
      .catch(fail);
    return () => {
      disposed = true;
      preview.current?.stop();
      preview.current = null;
    };
  }, [portraits, report]);

  return (
    <canvas
      ref={canvasRef}
      className={styles.preview}
      tabIndex={0}
      aria-label="Kéo hoặc dùng phím trái, phải để xoay. Nhấn Home để nhìn thẳng."
    />
  );
}
