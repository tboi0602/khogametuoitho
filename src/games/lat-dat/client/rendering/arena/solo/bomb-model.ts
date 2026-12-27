import * as T from "three";

export type TimeBombVisual = {
  root: T.Group;
  ring: T.Mesh;
  update: (
    headPos: { x: number; y: number; z: number },
    pelvisPos: { x: number; y: number; z: number },
    seconds: number,
    urgency: number,
    left: number,
    hidden: boolean,
    seed: number,
  ) => void;
  hide: () => void;
  dispose: () => void;
};

function drawLedDisplay(ctx: CanvasRenderingContext2D, text: string, urgent: boolean, blinkOn: boolean) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = "#160608";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#52121a";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  ctx.font = "900 58px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(120, 18, 26, 0.24)";
  ctx.fillText("88", width / 2, height / 2 + 3);

  ctx.shadowColor = urgent && blinkOn ? "#ffffff" : "#ff2626";
  ctx.shadowBlur = urgent ? 18 : 10;
  ctx.fillStyle = urgent && blinkOn ? "#fff1f2" : "#ff3333";
  ctx.fillText(text, width / 2, height / 2 + 3, width - 16);
  ctx.shadowBlur = 0;
}

/** Procedural crisp radial starburst flare texture for realistic fuse sparks. */
function createStarFlareTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  const cx = 48;
  const cy = 48;

  // Soft fiery radial glow
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 44);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.22, "rgba(255, 240, 150, 0.95)");
  grad.addColorStop(0.55, "rgba(255, 130, 20, 0.45)");
  grad.addColorStop(1, "rgba(255, 60, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);

  // Sharp multi-point starburst rays
  ctx.strokeStyle = "rgba(255, 252, 220, 0.92)";
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 6;
    const len = i % 2 === 0 ? 40 : 26;
    ctx.lineWidth = i % 2 === 0 ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * len, cy - Math.sin(a) * len);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
  }

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

type SparkStreak = {
  mesh: T.Mesh;
  mat: T.MeshBasicMaterial;
  /** Direction vector (normalized) & life offset so each spark shoots out smoothly in a continuous fountain. */
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  speed: number;
};

/**
 * Red Digital Time-Bomb (Bom hẹn giờ đỏ):
 * - 5 bundled crimson TNT sticks strapped with black electrical tape.
 * - Dual front & back glowing red LED countdown displays (`14`, `03`, or `??`).
 * - Flashing top red alarm beacon & colored detonator wires.
 * - Realistic multi-streak sizzling spark fountain + starburst flare (NO blocky diamonds!).
 * - Pulsing red warning halo ring under the bomb holder's feet.
 */
export function createTimeBombVisual(): TimeBombVisual {
  const root = new T.Group();
  const bombGroup = new T.Group();
  root.add(bombGroup);

  const stickMat = new T.MeshStandardMaterial({
    color: "#dc2626",
    roughness: 0.38,
    metalness: 0.14,
    emissive: new T.Color("#3a0707"),
  });
  const capMat = new T.MeshStandardMaterial({ color: "#7f1d1d", roughness: 0.55 });
  const tapeMat = new T.MeshStandardMaterial({ color: "#18181b", roughness: 0.72, metalness: 0.15 });
  const boxMat = new T.MeshStandardMaterial({ color: "#27272a", roughness: 0.45, metalness: 0.45 });
  const ledDomeMat = new T.MeshBasicMaterial({ color: "#ff2e2e" });

  // 5 bundled crimson red dynamite sticks laid horizontally
  const stickGeo = new T.CylinderGeometry(0.088, 0.088, 0.62, 12);
  stickGeo.rotateZ(Math.PI / 2);
  const capGeo = new T.CylinderGeometry(0.09, 0.09, 0.04, 12);
  capGeo.rotateZ(Math.PI / 2);

  const stickOffsets: [number, number][] = [
    [-0.085, 0.08],
    [0.085, 0.08],
    [-0.145, -0.06],
    [0, -0.06],
    [0.145, -0.06],
  ];
  for (const [oz, oy] of stickOffsets) {
    const stick = new T.Mesh(stickGeo, stickMat);
    stick.position.set(0, oy, oz);
    bombGroup.add(stick);
    for (const sx of [-0.31, 0.31]) {
      const cap = new T.Mesh(capGeo, capMat);
      cap.position.set(sx, oy, oz);
      bombGroup.add(cap);
    }
  }

  // Two heavy black straps wrapping the bundle
  const strapGeo = new T.BoxGeometry(0.075, 0.31, 0.46);
  for (const sx of [-0.18, 0.18]) {
    const strap = new T.Mesh(strapGeo, tapeMat);
    strap.position.set(sx, 0.005, 0);
    bombGroup.add(strap);
  }

  // Digital timer housing on top
  const timerBox = new T.Mesh(new T.BoxGeometry(0.32, 0.2, 0.38), boxMat);
  timerBox.position.set(0, 0.21, 0);
  bombGroup.add(timerBox);

  // Dual front/back glowing LED countdown screens
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 80;
  const ctx = canvas.getContext("2d")!;
  drawLedDisplay(ctx, "15", false, false);
  const ledTex = new T.CanvasTexture(canvas);
  ledTex.colorSpace = T.SRGBColorSpace;
  const screenMat = new T.MeshBasicMaterial({ map: ledTex });
  const screenGeo = new T.PlaneGeometry(0.27, 0.15);

  const frontScreen = new T.Mesh(screenGeo, screenMat);
  frontScreen.position.set(0, 0.21, 0.194);
  bombGroup.add(frontScreen);

  const backScreen = new T.Mesh(screenGeo, screenMat);
  backScreen.position.set(0, 0.21, -0.194);
  backScreen.rotation.y = Math.PI;
  bombGroup.add(backScreen);

  // Flashing red LED beacon bulb on top
  const beaconBase = new T.Mesh(new T.CylinderGeometry(0.052, 0.062, 0.04, 10), tapeMat);
  beaconBase.position.set(0, 0.325, 0);
  bombGroup.add(beaconBase);

  const beacon = new T.Mesh(new T.SphereGeometry(0.056, 12, 10), ledDomeMat);
  beacon.position.set(0, 0.362, 0);
  bombGroup.add(beacon);

  // Colored detonator wires looping into the dynamite sticks
  const wireColors = ["#ef4444", "#facc15", "#38bdf8"];
  const wireMats = wireColors.map((col) => new T.MeshStandardMaterial({ color: col, roughness: 0.45 }));
  const wireGeo = new T.TorusGeometry(0.11, 0.015, 6, 12, Math.PI * 0.95);
  for (let i = 0; i < 3; i++) {
    const zOff = (i - 1) * 0.075;
    for (const side of [-1, 1]) {
      const wire = new T.Mesh(wireGeo, wireMats[i]);
      wire.position.set(side * 0.22, 0.14, zOff);
      wire.rotation.z = side > 0 ? -0.35 : 0.35;
      bombGroup.add(wire);
    }
  }

  // =========================================================================
  // REALISTIC MULTI-STREAK SIZZLING SPARK FOUNTAIN + STARBURST FLARES!
  // =========================================================================
  const flareTex = createStarFlareTexture();
  const flareMatL = new T.SpriteMaterial({
    map: flareTex,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const flareMatR = flareMatL.clone();
  const flareLeft = new T.Sprite(flareMatL);
  flareLeft.position.set(-0.32, 0.16, 0);
  bombGroup.add(flareLeft);
  const flareRight = new T.Sprite(flareMatR);
  flareRight.position.set(0.32, 0.16, 0);
  bombGroup.add(flareRight);

  // 16 tiny ultra-thin flying spark streaks spraying off both fuse ends in parabolic arcs
  const streakGeo = new T.BoxGeometry(0.015, 0.015, 0.115);
  const streaks: SparkStreak[] = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const angle = ((i * 2.39996) % (Math.PI * 2));
    const spread = 0.45 + ((i * 37) % 10) * 0.07;
    const vx = side * (0.65 + spread * 0.65);
    const vy = 0.75 + ((i * 19) % 10) * 0.11;
    const vz = Math.sin(angle) * spread * 0.85;
    const mat = new T.MeshBasicMaterial({ color: "#fff7ad", transparent: true, opacity: 1 });
    const mesh = new T.Mesh(streakGeo, mat);
    bombGroup.add(mesh);
    streaks.push({
      mesh,
      mat,
      vx,
      vy,
      vz,
      phase: (i / 16) + ((i * 13) % 7) * 0.04,
      speed: 1.85 + (i % 4) * 0.35,
    });
  }

  // Pulsing red danger halo ring beneath the holder's feet
  const ringMat = new T.MeshBasicMaterial({
    color: "#ff2d2d",
    transparent: true,
    opacity: 0.7,
    side: T.DoubleSide,
  });
  const ring = new T.Mesh(new T.RingGeometry(0.58, 0.84, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;

  root.visible = false;
  let lastKey = "";

  return {
    root,
    ring,
    update(headPos, pelvisPos, seconds, urgency, left, hidden, seed) {
      root.visible = true;
      ring.visible = true;

      const freq = 6 + urgency * 28;
      const flash = Math.sin(seconds * freq) > 0;
      const bob = Math.sin(seconds * 6.5 + seed) * 0.07;

      const shakeAmt = urgency > 0.5 ? (urgency - 0.5) * 0.095 : 0;
      const jx = shakeAmt ? Math.sin(seconds * 58 + seed) * shakeAmt : 0;
      const jz = shakeAmt ? Math.cos(seconds * 63 + seed) * shakeAmt : 0;

      root.position.set(headPos.x + jx, headPos.y + 0.96 + bob, headPos.z + jz);
      bombGroup.rotation.y = seconds * (1.2 + urgency * 2.2) + seed;
      bombGroup.rotation.z = Math.sin(seconds * (4 + urgency * 14)) * (0.06 + urgency * 0.1);

      const scalePulse = 1.06 + (flash ? 0.07 + urgency * 0.16 : 0);
      bombGroup.scale.setScalar(scalePulse);

      stickMat.emissive.setHex(flash ? (urgency > 0.65 ? 0xe11d1d : 0x8f1414) : 0x350606);
      ledDomeMat.color.setHex(flash ? 0xffffff : 0xff2222);
      beacon.scale.setScalar(flash ? 1.38 : 0.85);

      // Animate starburst core flares at both wire tips
      const fScaleL = 0.24 + Math.abs(Math.sin(seconds * 27 + seed)) * (0.14 + urgency * 0.14);
      const fScaleR = 0.24 + Math.abs(Math.cos(seconds * 31 + seed)) * (0.14 + urgency * 0.14);
      flareLeft.scale.set(fScaleL, fScaleL, 1);
      flareRight.scale.set(fScaleR, fScaleR, 1);
      flareMatL.rotation = seconds * 9;
      flareMatR.rotation = -seconds * 11;

      // Animate all 16 fine flying spark streaks along parabolic gravity arcs
      const rateMul = 1 + urgency * 1.15;
      for (let i = 0; i < streaks.length; i++) {
        const sp = streaks[i];
        const side = i % 2 === 0 ? 1 : -1;
        const life = (seconds * sp.speed * rateMul + sp.phase) % 1;
        const px = side * 0.31 + sp.vx * life * 0.36;
        const py = 0.15 + sp.vy * life * 0.34 - 0.55 * life * life;
        const pz = sp.vz * life * 0.36;
        sp.mesh.position.set(px, py, pz);
        // Point streak roughly along instantaneous velocity vector
        const dx = sp.vx * 0.36;
        const dy = sp.vy * 0.34 - 1.1 * life;
        const dz = sp.vz * 0.36;
        sp.mesh.lookAt(
          root.position.x + px + dx,
          root.position.y + py + dy,
          root.position.z + pz + dz,
        );
        const shrink = Math.max(0.15, 1 - life * 0.85);
        sp.mesh.scale.set(shrink, shrink, 0.7 + (1 - life) * 0.9);
        sp.mat.opacity = life < 0.15 ? life / 0.15 : Math.max(0, 1 - life);
        // Transition hot white -> bright gold -> glowing ember orange
        sp.mat.color.setHex(life < 0.28 ? 0xffffff : life < 0.62 ? 0xfde047 : 0xff5a1f);
      }

      // Update LED screen texture only when text or urgent flash state changes
      const display = hidden ? "??" : String(Math.max(0, left)).padStart(2, "0");
      const urgent = urgency > 0.65;
      const key = `${display}|${urgent ? (flash ? 1 : 0) : 0}`;
      if (key !== lastKey) {
        lastKey = key;
        drawLedDisplay(ctx, display, urgent, flash);
        ledTex.needsUpdate = true;
      }

      // Ground warning ring under holder's feet
      ring.position.set(pelvisPos.x, pelvisPos.y - 0.82, pelvisPos.z);
      const ringScale = 1 + Math.sin(seconds * freq) * (0.1 + urgency * 0.14);
      ring.scale.setScalar(ringScale);
      ringMat.opacity = 0.38 + urgency * 0.5;
      ringMat.color.setHex(flash && urgent ? 0xffaa00 : 0xff2626);
    },
    hide() {
      root.visible = false;
      ring.visible = false;
    },
    dispose() {
      ledTex.dispose();
      flareTex.dispose();
      stickGeo.dispose();
      capGeo.dispose();
      strapGeo.dispose();
      screenGeo.dispose();
      wireGeo.dispose();
      streakGeo.dispose();
      stickMat.dispose();
      capMat.dispose();
      tapeMat.dispose();
      boxMat.dispose();
      ledDomeMat.dispose();
      screenMat.dispose();
      flareMatL.dispose();
      flareMatR.dispose();
      ringMat.dispose();
      for (const m of wireMats) m.dispose();
      for (const sp of streaks) sp.mat.dispose();
    },
  };
}
