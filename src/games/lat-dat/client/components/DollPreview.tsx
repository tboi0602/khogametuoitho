"use client";
import { useEffect, useRef } from "react";
import * as T from "three";
import { PARTS } from "../../logic/ragdoll/anatomy";
import type { Look } from "../../logic/look";
import { cloudIsle } from "../../logic/levels/cloud-isle";
import { buildDoll, type DollModel } from "../rendering/characters/doll/body";
import { buildLighting } from "../rendering/lighting";
import { loadModels, type Models } from "../rendering/assets/models";
import styles from "./customizer.module.css";

/** Draws a slowly turning standing doll on `canvas` until the returned function is called. */
function startPreview(canvas: HTMLCanvasElement, look: Look, models: Models, onDoll: (doll: DollModel | null) => void) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene();
  // Same daylight as in the match, without shadows.
  const lighting = buildLighting(renderer, scene, { shadows: false });
  lighting.follow(0, 1, 0);
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0.5, 1.5, 4.6);
  camera.lookAt(0, 1.15, 0);
  const doll = buildDoll(look, models.doll);
  onDoll(doll);
  doll.parts.forEach((part, i) => part.position.set(...PARTS[i].at));
  scene.add(doll.root);
  let raf = 0;
  let last = performance.now();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    doll.update(Math.min(0.1, (now - last) / 1000));
    last = now;
    const { clientWidth: w, clientHeight: h } = canvas;
    if (w && h && canvas.width !== Math.floor(w * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    doll.root.rotation.y = 0.25 + Math.sin(now / 1600) * 0.55;
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    onDoll(null);
    doll.dispose();
    lighting.dispose();
    renderer.dispose();
  };
}

/** Slowly turning standing doll for the customiser, shown once the doll model has loaded. */
export default function DollPreview({ look }: { look: Look }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dollRef = useRef<DollModel | null>(null);
  const lookRef = useRef(look);

  useEffect(() => {
    lookRef.current = look;
    dollRef.current?.setLook(look);
  }, [look]);

  useEffect(() => {
    let disposed = false;
    let stop = () => {};
    void loadModels(cloudIsle).then((models) => {
      if (disposed || !canvasRef.current) return;
      stop = startPreview(canvasRef.current, lookRef.current, models, (doll) => { dollRef.current = doll; });
    });
    return () => { disposed = true; stop(); };
  }, []);

  return <canvas ref={canvasRef} className={styles.preview} aria-label="Xem trước nhân vật" />;
}
