import * as T from "three";
import { BIND_PARTS as PARTS, PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import type { DollMesh } from "./doll-mesh";
import { HEAD_CENTER, HEAD_R } from "./proportions";

/**
 * The doll's face: a painted canvas on a thin shell that follows the real head surface (cast
 * out from the head centre), so the paint never floats or sinks. Styles by index of `FACES`
 * (look.ts), plus shared blink and "falling" moods. The nose is a mesh (see body.ts).
 */

type Mood = "calm" | "blink" | "scared";

/** Features are drawn on a 512 × 384 design grid, at 320 px per radian around the head centre; the
 * canvas is twice that for crisp edges. */
const W = 512, H = 384, RES = 2;
const PX_PER_RAD = 320;
const SPAN_U = W / PX_PER_RAD, SPAN_V = H / PX_PER_RAD;
/** How far the paint sits off the skin (m). */
const LIFT = 0.0035;
const INK = "#2e2420";
const IRIS = "#5a3d2b";
const LIPS = "#d4707c";

// Feature positions on the design grid (x = 256 is the middle of the face, y = 192 the head
// centre's height). The nose mesh spans y ≈ 205–297, so the mouth sits just under it.
const EYE_DX = 100, EYE_Y = 184, BROW_Y = 122, MOUTH_Y = 328, CHEEK_DX = 150, CHEEK_Y = 262;

type Ctx = CanvasRenderingContext2D;

function stroke(c: Ctx, width: number, color = INK) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
}

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

/** An open eye: white, iris, pupil and two highlights; `size` scales it. */
function eye(c: Ctx, x: number, size: number, lashes = false) {
  const rx = 28 * size, ry = 34 * size;
  ellipse(c, x, EYE_Y, rx, ry, "#fffdf8");
  c.save();
  c.beginPath();
  c.ellipse(x, EYE_Y, rx, ry, 0, 0, Math.PI * 2);
  c.clip();
  ellipse(c, x, EYE_Y + 5 * size, 22 * size, 25 * size, IRIS);
  ellipse(c, x, EYE_Y + 6 * size, 12 * size, 14 * size, "#1c1410");
  c.restore();
  stroke(c, 4.5);
  c.beginPath();
  c.ellipse(x, EYE_Y, rx, ry, 0, 0, Math.PI * 2);
  c.stroke();
  ellipse(c, x - 8 * size, EYE_Y - 9 * size, 7.5 * size, 8 * size, "#ffffff");
  ellipse(c, x + 9 * size, EYE_Y + 13 * size, 3.5 * size, 3.5 * size, "rgba(255,255,255,0.85)");
  if (lashes) {
    stroke(c, 5);
    const out = x < 256 ? -1 : 1;
    for (const k of [0, 1]) {
      c.beginPath();
      c.moveTo(x + out * rx * (0.62 + k * 0.28), EYE_Y - ry * (0.78 - k * 0.32));
      c.lineTo(x + out * (rx * (0.62 + k * 0.28) + 13), EYE_Y - ry * (0.78 - k * 0.32) - 11);
      c.stroke();
    }
  }
}

/** A closed eye: ∩ when happy, ∪ for a blink. */
function closedEye(c: Ctx, x: number, happy: boolean) {
  stroke(c, 9);
  c.beginPath();
  if (happy) c.arc(x, EYE_Y + 14, 28, Math.PI * 1.15, Math.PI * 1.85);
  else c.arc(x, EYE_Y - 14, 28, Math.PI * 0.15, Math.PI * 0.85);
  c.stroke();
}

function brows(c: Ctx, lift = 0, tilt = 0) {
  stroke(c, 9, "rgba(46,36,32,0.85)");
  for (const side of [-1, 1]) {
    const x = 256 + side * EYE_DX;
    c.beginPath();
    c.moveTo(x - 26 * side, BROW_Y - lift + tilt * 10);
    c.quadraticCurveTo(x, BROW_Y - lift - 12, x + 28 * side, BROW_Y - lift - tilt * 10 + 4);
    c.stroke();
  }
}

function cheeks(c: Ctx, strength = 0.34) {
  for (const x of [256 - CHEEK_DX, 256 + CHEEK_DX]) {
    const g = c.createRadialGradient(x, CHEEK_Y, 0, x, CHEEK_Y, 46);
    g.addColorStop(0, `rgba(255, 112, 128, ${strength})`);
    g.addColorStop(1, "rgba(255, 112, 128, 0)");
    c.fillStyle = g;
    c.fillRect(x - 48, CHEEK_Y - 48, 96, 96);
  }
}

/** Closed smiling lips: a coloured crescent with a dark parting line. */
function smile(c: Ctx, width: number, depth: number) {
  c.fillStyle = LIPS;
  c.beginPath();
  c.moveTo(256 - width, MOUTH_Y - depth / 2);
  c.quadraticCurveTo(256, MOUTH_Y + depth * 1.6, 256 + width, MOUTH_Y - depth / 2);
  c.quadraticCurveTo(256, MOUTH_Y + depth * 0.5, 256 - width, MOUTH_Y - depth / 2);
  c.fill();
  stroke(c, 5.5);
  c.beginPath();
  c.moveTo(256 - width, MOUTH_Y - depth / 2);
  c.quadraticCurveTo(256, MOUTH_Y + depth, 256 + width, MOUTH_Y - depth / 2);
  c.stroke();
}

/** An open mouth (dark inside, lips around); `teeth` adds a white top row, `tongue` a pink bottom. */
function openMouth(c: Ctx, width: number, height: number, teeth: boolean, tongue: boolean) {
  const top = MOUTH_Y - height * 0.3;
  const path = () => {
    c.beginPath();
    c.moveTo(256 - width, top);
    c.quadraticCurveTo(256, top - height * 0.15, 256 + width, top);
    c.quadraticCurveTo(256 + width * 0.8, top + height * 1.1, 256, top + height * 1.1);
    c.quadraticCurveTo(256 - width * 0.8, top + height * 1.1, 256 - width, top);
    c.closePath();
  };
  path();
  c.fillStyle = "#5a1f27";
  c.fill();
  c.save();
  path();
  c.clip();
  if (teeth) { c.fillStyle = "#fffdf6"; c.fillRect(256 - width, top - 4, width * 2, height * 0.3); }
  if (tongue) ellipse(c, 256 + 4, top + height, width * 0.55, height * 0.42, "#f07f8e");
  c.restore();
  stroke(c, 6, LIPS);
  path();
  c.stroke();
}

function paint(style: number, mood: Mood) {
  const canvas = document.createElement("canvas");
  canvas.width = W * RES;
  canvas.height = H * RES;
  const c = canvas.getContext("2d")!;
  c.scale(RES, RES);
  const left = 256 - EYE_DX, right = 256 + EYE_DX;

  if (mood === "scared") {
    cheeks(c, 0.18);
    for (const x of [left, right]) {
      ellipse(c, x, EYE_Y, 32, 37, "#fffdf8");
      stroke(c, 4.5);
      c.beginPath();
      c.ellipse(x, EYE_Y, 32, 37, 0, 0, Math.PI * 2);
      c.stroke();
      ellipse(c, x, EYE_Y + 3, 9, 9, "#1c1410");
    }
    brows(c, 18, 1);
    openMouth(c, 20, 36, false, false);
    return canvas;
  }

  cheeks(c, style === 5 ? 0.5 : 0.42);
  if (mood === "blink") {
    closedEye(c, left, false);
    closedEye(c, right, false);
  } else if (style === 1) {
    eye(c, left, 1.35);
    eye(c, right, 1.35);
  } else if (style === 2) {
    eye(c, left, 1.15);
    closedEye(c, right, true);
  } else if (style === 3) {
    // Sleepy: heavy lids cover the top half.
    for (const x of [left, right]) {
      eye(c, x, 1.1);
      c.save();
      c.beginPath();
      c.rect(x - 45, EYE_Y - 45, 90, 45);
      c.clip();
      c.globalCompositeOperation = "destination-out";
      ellipse(c, x, EYE_Y, 33, 39, "#000");
      c.restore();
      stroke(c, 6);
      c.beginPath();
      c.moveTo(x - 31, EYE_Y);
      c.quadraticCurveTo(x, EYE_Y + 6, x + 31, EYE_Y);
      c.stroke();
    }
  } else if (style === 4) {
    eye(c, left, 1.5, true);
    eye(c, right, 1.5, true);
  } else if (style === 5) {
    closedEye(c, left, true);
    closedEye(c, right, true);
  } else {
    eye(c, left, 1.1);
    eye(c, right, 1.1);
  }

  if (style === 3) brows(c, -4);
  else if (style === 2) brows(c, 4, -0.5);
  else brows(c, style === 1 ? 8 : 0);

  if (style === 1) {
    // A small round "o".
    ellipse(c, 256, MOUTH_Y + 2, 16, 19, LIPS);
    ellipse(c, 256, MOUTH_Y + 2, 9, 11, "#5a1f27");
  } else if (style === 2) {
    openMouth(c, 30, 26, false, true);
  } else if (style === 3) {
    smile(c, 18, 5);
  } else if (style === 5) {
    openMouth(c, 38, 34, true, true);
  } else {
    smile(c, 34, 14);
  }
  return canvas;
}

// A handful of textures shared by every doll on the page; kept for the page's lifetime.
const cache = new Map<string, T.Texture>();
function faceTexture(style: number, mood: Mood) {
  const key = `${style}:${mood}`;
  let texture = cache.get(key);
  if (!texture) {
    texture = new T.CanvasTexture(paint(style, mood));
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    cache.set(key, texture);
  }
  return texture;
}

const HEAD_AT = new T.Vector3(...PARTS[PART_INDEX.head].at);
const shells = new WeakMap<DollMesh, T.BufferGeometry>();

/**
 * The decal shell in the head socket's frame: a grid of rays from the head centre spanning
 * SPAN_U × SPAN_V, each ending just outside the skin. Shared by every doll on the page.
 */
function faceShell(doll: DollMesh) {
  let geometry = shells.get(doll);
  if (geometry) return geometry;
  const cols = 40, rows = 30;
  const centre = new T.Vector3(...HEAD_CENTER).add(HEAD_AT);
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = (j / rows - 0.5) * SPAN_V;
    for (let i = 0; i <= cols; i++) {
      const u = (i / cols - 0.5) * SPAN_U;
      const dir = new T.Vector3(Math.sin(u) * Math.cos(v), Math.sin(v), Math.cos(u) * Math.cos(v));
      const hit = doll.castOut(centre, dir) ?? centre.clone().addScaledVector(dir, HEAD_R);
      hit.addScaledVector(dir, LIFT).sub(HEAD_AT);
      position.push(hit.x, hit.y, hit.z);
      uv.push(i / cols, j / rows);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
      index.push(a, b, d, a, d, c);
    }
  }
  geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  shells.set(doll, geometry);
  return geometry;
}

/** Seconds a fall must keep the scared face after it ends, so it doesn't flicker. */
const SCARED_HOLD = 0.6;

export function buildFace(doll: DollMesh) {
  const material = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new T.Mesh(faceShell(doll), material);
  mesh.renderOrder = 1;

  let style = 0;
  let mood: Mood = "calm";
  let nextBlink = 2 + Math.random() * 3;
  let blinkLeft = 0;
  let scaredLeft = 0;
  const show = (next: Mood) => {
    if (material.map && next === mood) return;
    // Only the first map changes the shader; swapping textures later needs no recompile.
    if (!material.map) material.needsUpdate = true;
    mood = next;
    material.map = faceTexture(style, mood);
  };
  show("calm");

  return {
    mesh,
    setStyle(next: number) {
      style = next;
      material.map = faceTexture(style, mood);
    },
    /** `falling` comes from the drawn pose only; gameplay never sees the face. */
    update(dt: number, falling: boolean) {
      scaredLeft = falling ? SCARED_HOLD : Math.max(0, scaredLeft - dt);
      if (scaredLeft > 0) return show("scared");
      nextBlink -= dt;
      if (nextBlink <= 0) { blinkLeft = 0.13; nextBlink = 2.5 + Math.random() * 3; }
      blinkLeft = Math.max(0, blinkLeft - dt);
      show(blinkLeft > 0 ? "blink" : "calm");
    },
    /** The shell geometry is shared; only this face's material is freed. */
    dispose() {
      material.dispose();
    },
  };
}
