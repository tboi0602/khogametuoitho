"use client";
import { useEffect, useRef } from "react";
import * as T from "three";
import { createLineup, type PreviewPlayer } from "./preview-lineup";
import { cloudIsle } from "../../logic/levels/cloud-isle";
import { buildDoll } from "../rendering/characters/doll/body";
import { buildLighting } from "../rendering/lighting";
import { loadModels, type Models } from "../rendering/assets/models";
import styles from "./customizer.module.css";
import { outfits } from "./wardrobe";

function startPreview(canvas: HTMLCanvasElement, players: PreviewPlayer[], models: Models, portraits: (urls: string[]) => void) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene();
  // Same daylight as in the match, without shadows.
  const lighting = buildLighting(renderer, scene, { shadows: false });
  lighting.follow(0, 1, 0);
  const fill = new T.DirectionalLight(0xfff7ee, 1.35);
  fill.position.set(-2, 3, 5);
  scene.add(fill);
  const doll = buildDoll(players[0].look, models.doll);
  scene.add(doll.root);
  // Render the cards once with this same WebGL context, before the first full frame.
  const portrait = new T.PerspectiveCamera(32, 1, 0.1, 10);
  portrait.position.set(0.4, 1.62, 2.7);
  portrait.lookAt(0, 1.66, 0);
  renderer.setSize(146, 146, false);
  portraits(outfits.map(item => {
    doll.setLook(item.look);
    doll.update(0);
    renderer.render(scene, portrait);
    return canvas.toDataURL();
  }));
  scene.remove(doll.root);
  doll.dispose();
  const lineup = createLineup(scene, models.doll);
  lineup.sync(players);
  let pointer: number | null = null, lastX = 0;
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    lastX = e.clientX;
  };
  canvas.onpointermove = e => {
    if (pointer !== e.pointerId) return;
    lineup.rotate((e.clientX - lastX) * 0.018);
    lastX = e.clientX;
  };
  canvas.onlostpointercapture = () => { pointer = null; };
  canvas.ondblclick = lineup.reset;
  canvas.onkeydown = e => {
    if (e.key === "Home") lineup.reset();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      lineup.rotate(e.key === "ArrowRight" ? 0.3 : -0.3);
    }
  };
  let raf = 0;
  let last = performance.now();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const { clientWidth: w, clientHeight: h } = canvas;
    if (w && h && (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio()))) {
      renderer.setSize(w, h, false);
    }
    lineup.draw(renderer, canvas, now, dt);
  };
  raf = requestAnimationFrame(frame);
  return { sync: lineup.sync, stop() {
    cancelAnimationFrame(raf);
    canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = canvas.ondblclick = canvas.onkeydown = null;
    lineup.sync([]);
    lighting.dispose();
    renderer.dispose();
  }};
}

export default function DollPreview({ players, portraits }: { players: PreviewPlayer[]; portraits: (urls: string[]) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const preview = useRef<ReturnType<typeof startPreview> | null>(null);
  const roster = useRef(players);

  useEffect(() => {
    roster.current = players;
    preview.current?.sync(players);
  }, [players]);

  useEffect(() => {
    let disposed = false;
    void loadModels(cloudIsle).then((models) => {
      if (disposed || !canvasRef.current) return;
      preview.current = startPreview(canvasRef.current, roster.current, models, portraits);
    });
    return () => { disposed = true; preview.current?.stop(); preview.current = null; };
  }, [portraits]);

  return <canvas ref={canvasRef} className={styles.preview} tabIndex={0} aria-label="Kéo hoặc dùng phím trái, phải để xoay. Nhấn Home để nhìn thẳng." />;
}
