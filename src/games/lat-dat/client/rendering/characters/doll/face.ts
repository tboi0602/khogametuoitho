import * as T from "three";
import { animeFace, FACES, type BodyBuild } from "../../../../logic/look";
import { faceAccents } from "./anime/face-accents";
import { BIND_PARTS as PARTS, PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import type { DollMesh } from "./doll-mesh";
import {
  drawBrows,
  drawCheeks,
  drawCuteEye,
  drawMinimalNose,
  ellipse,
  EYE_DX,
  EYE_Y,
  INK,
  IRIS_THEMES,
  LIPS,
  MOUTH_Y,
  SOFT_INK,
  stroke,
  type Ctx,
} from "./face-eyes";
import { HEAD_CENTER, HEAD_R } from "./proportions";

/**
 * The doll's face: a painted canvas on a thin shell that follows the real head surface (cast
 * out from the head centre), so the paint never floats or sinks. Styles by index of `FACES`
 * (look.ts), adapted to Nam/Nữ builds, plus shared blink, dizzy, and "falling" moods.
 */

type Mood = "calm" | "blink" | "scared" | "dizzy";

/** Features are drawn on a 512 × 384 design grid, at 320 px per radian around the head centre; the
 * canvas is twice that for crisp edges. */
const W = 512, H = 384, RES = 2;
const PX_PER_RAD = 320;
const SPAN_U = W / PX_PER_RAD, SPAN_V = H / PX_PER_RAD;
/** How far the paint sits off the skin (m). */
const LIFT = 0.0035;

/** A closed eye: ∩ when happy, ∪ for a blink, with soft lashes for Nữ. */
function closedEye(c: Ctx, x: number, happy: boolean, build: BodyBuild) {
  const female = build === "female";
  stroke(c, female ? 6.8 : 7.4, INK);
  c.beginPath();
  if (happy) c.arc(x, EYE_Y + 14, 27, Math.PI * 1.14, Math.PI * 1.86);
  else c.arc(x, EYE_Y - 10, 26, Math.PI * 0.16, Math.PI * 0.84);
  c.stroke();
  if (female) {
    const out = x < 256 ? -1 : 1;
    stroke(c, 4.2, INK);
    c.beginPath();
    c.moveTo(x + out * 24, EYE_Y + (happy ? 4 : 4));
    c.lineTo(x + out * 33, EYE_Y + (happy ? -2 : 9));
    c.stroke();
  }
}

/** Zoro's scarred closed eye: a firm flat lid line beneath the vertical scar. */
function scarredEye(c: Ctx, x: number) {
  stroke(c, 7.5, INK);
  c.beginPath();
  c.moveTo(x - 30, EYE_Y + 2);
  c.quadraticCurveTo(x, EYE_Y + 9, x + 30, EYE_Y - 2);
  c.stroke();
}

/** Sweet chibi closed smile with optional soft rosy lip tint. */
function smile(c: Ctx, width: number, depth: number, rosy = false) {
  if (rosy) {
    c.fillStyle = "rgba(232, 128, 140, 0.36)";
    c.beginPath();
    c.ellipse(256, MOUTH_Y + depth * 0.65, width * 0.62, Math.max(4, depth * 0.55), 0, 0, Math.PI * 2);
    c.fill();
  }
  stroke(c, 4.6, SOFT_INK);
  c.beginPath();
  c.moveTo(256 - width, MOUTH_Y - depth * 0.35);
  c.quadraticCurveTo(256, MOUTH_Y + depth * 1.15, 256 + width, MOUTH_Y - depth * 0.35);
  c.stroke();
}

/** Adorable cat `:3` mouth. */
function catMouth(c: Ctx) {
  stroke(c, 4.8, SOFT_INK);
  c.beginPath();
  c.moveTo(256 - 26, MOUTH_Y - 2);
  c.quadraticCurveTo(256 - 13, MOUTH_Y + 14, 256, MOUTH_Y - 2);
  c.quadraticCurveTo(256 + 13, MOUTH_Y + 14, 256 + 26, MOUTH_Y - 2);
  c.stroke();
}

/** Cute open mouth (berry rose inside, coral tongue, optional clean top teeth). */
function openMouth(c: Ctx, width: number, height: number, teeth: boolean, tongue: boolean) {
  const top = MOUTH_Y - height * 0.28;
  const path = () => {
    c.beginPath();
    c.moveTo(256 - width, top);
    c.quadraticCurveTo(256, top - height * 0.12, 256 + width, top);
    c.quadraticCurveTo(256 + width * 0.85, top + height * 1.05, 256, top + height * 1.05);
    c.quadraticCurveTo(256 - width * 0.85, top + height * 1.05, 256 - width, top);
    c.closePath();
  };
  path();
  c.fillStyle = "#8d3444";
  c.fill();
  c.save();
  path();
  c.clip();
  if (teeth) {
    c.fillStyle = "#fffefa";
    c.fillRect(256 - width, top - 4, width * 2, height * 0.28);
  }
  if (tongue) ellipse(c, 256, top + height * 0.92, width * 0.65, height * 0.48, "#ff93a2");
  c.restore();
  stroke(c, 4.2, "#b55d68");
  path();
  c.stroke();
}

function paint(style: number, mood: Mood, build: BodyBuild, minimalNose: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = W * RES;
  canvas.height = H * RES;
  const c = canvas.getContext("2d")!;
  c.scale(RES, RES);
  const left = 256 - EYE_DX, right = 256 + EYE_DX;
  const female = build === "female";

  const anime = animeFace(style);
  const expression = FACES[style];
  if (expression === "Vệt đỏ") {
    for (const x of [left, right]) {
      c.fillStyle = "#b33739";
      c.beginPath();
      c.moveTo(x - 10, EYE_Y + 42);
      c.lineTo(x + 10, EYE_Y + 42);
      c.lineTo(x + Math.sign(x - 256) * 28, EYE_Y + 94);
      c.fill();
    }
    c.fillRect(248, MOUTH_Y + 26, 16, 28);
  }
  if (anime && anime !== "zoro") faceAccents(c, anime);

  if (mood === "dizzy") {
    drawCheeks(c, build, 0.5);
    for (const x of [left, right]) {
      ellipse(c, x, EYE_Y, 37, 39, "#fffdf7");
      stroke(c, 6.2, INK);
      c.beginPath();
      for (let i = 0; i <= 72; i++) {
        const radius = 2 + i * 0.44, a = i * 0.19;
        c.lineTo(x + radius * Math.cos(a), EYE_Y + radius * Math.sin(a));
      }
      c.stroke();
    }
    drawBrows(c, build, 4, -1);
    if (minimalNose) drawMinimalNose(c);
    stroke(c, 5.8, SOFT_INK);
    c.beginPath();
    c.moveTo(226, MOUTH_Y);
    c.bezierCurveTo(246, MOUTH_Y - 28, 266, MOUTH_Y + 28, 286, MOUTH_Y);
    c.stroke();
    return canvas;
  }

  if (mood === "scared") {
    drawCheeks(c, build, 0.2);
    for (const x of anime === "zoro" ? [left] : [left, right]) {
      ellipse(c, x, EYE_Y, 30, 35, "#fffdf8");
      stroke(c, 4.2, INK);
      c.beginPath();
      c.ellipse(x, EYE_Y, 30, 35, 0, 0, Math.PI * 2);
      c.stroke();
      ellipse(c, x, EYE_Y + 2, 8.5, 8.5, INK);
      ellipse(c, x - 3, EYE_Y - 2, 3, 3, "#ffffff");
    }
    if (anime === "zoro") {
      scarredEye(c, right);
      faceAccents(c, "zoro");
    }
    drawBrows(c, build, 16, 1);
    if (minimalNose) drawMinimalNose(c);
    openMouth(c, 18, 30, false, true);
    return canvas;
  }

  const blushStrength =
    expression === "Mèo con" || expression === "Long lánh" ? 0.56
    : expression === "Dịu dàng" || style === 5 ? 0.50
    : expression === "Ngầu lòi" || anime === "zoro" || anime === "sasuke" ? 0.22
    : 0.40;
  drawCheeks(c, build, blushStrength);

  if (mood === "blink") {
    closedEye(c, left, false, build);
    if (anime === "zoro") scarredEye(c, right);
    else closedEye(c, right, false, build);
  } else if (anime === "zoro") {
    drawCuteEye(c, left, { size: 0.96, build: "male", palette: IRIS_THEMES.dark, lashes: false, halfLid: 0.14 });
    scarredEye(c, right);
  } else if (anime) {
    const palette =
      anime === "sakura" ? IRIS_THEMES.emerald
      : anime === "naruto" ? IRIS_THEMES.blue
      : IRIS_THEMES.dark;
    const eyeSize = anime === "luffy" || anime === "sakura" ? 1.08 : anime === "naruto" ? 1.04 : 0.94;
    const eyeBuild: BodyBuild = anime === "sakura" ? "female" : build;
    for (const x of [left, right]) {
      drawCuteEye(c, x, {
        size: eyeSize,
        build: eyeBuild,
        palette,
        lashes: anime === "sakura" || female,
        halfLid: anime === "sasuke" ? 0.18 : 0,
      });
    }
  } else if (expression === "Mắt biển" || expression === "Vệt đỏ") {
    const blue = expression === "Mắt biển";
    for (const x of [left, right]) {
      drawCuteEye(c, x, {
        size: blue ? 1.08 : 0.98,
        build,
        palette: blue ? IRIS_THEMES.blue : IRIS_THEMES.crimson,
        lashes: blue || female,
      });
    }
  } else if (expression === "Long lánh") {
    for (const x of [left, right]) {
      drawCuteEye(c, x, { size: 1.15, build, palette: IRIS_THEMES.amber, lashes: true, star: true });
    }
  } else if (expression === "Mèo con") {
    for (const x of [left, right]) {
      drawCuteEye(c, x, { size: 1.1, build, palette: IRIS_THEMES.amber, lashes: female });
    }
  } else if (expression === "Ngầu lòi") {
    for (const x of [left, right]) {
      drawCuteEye(c, x, { size: 0.96, build, palette: IRIS_THEMES.dark, lashes: female, halfLid: 0.28 });
    }
  } else if (expression === "Dịu dàng") {
    for (const x of [left, right]) {
      drawCuteEye(c, x, { size: 1.08, build: "female", palette: IRIS_THEMES.warm, lashes: true });
    }
  } else if (style === 1) {
    for (const x of [left, right]) drawCuteEye(c, x, { size: 1.14, build, palette: IRIS_THEMES.warm });
  } else if (style === 2) {
    drawCuteEye(c, left, { size: 1.04, build, palette: IRIS_THEMES.warm });
    closedEye(c, right, true, build);
  } else if (style === 3) {
    for (const x of [left, right]) {
      drawCuteEye(c, x, { size: 1.0, build, palette: IRIS_THEMES.warm, halfLid: 0.44 });
    }
  } else if (style === 4) {
    for (const x of [left, right]) {
      drawCuteEye(c, x, { size: 1.16, build, palette: IRIS_THEMES.amber, lashes: true });
    }
  } else if (style === 5) {
    closedEye(c, left, true, build);
    closedEye(c, right, true, build);
  } else {
    for (const x of [left, right]) {
      drawCuteEye(c, x, { size: 1.04, build, palette: female ? IRIS_THEMES.amber : IRIS_THEMES.warm });
    }
  }

  if (anime === "zoro") faceAccents(c, "zoro");
  if (minimalNose) drawMinimalNose(c);

  if (anime === "zoro" || anime === "sasuke" || anime === "naruto" || expression === "Ngầu lòi") {
    drawBrows(c, build, 0, 1.15);
  } else if (style === 3) {
    drawBrows(c, build, -4, -0.35);
  } else if (style === 2) {
    drawBrows(c, build, 4, -0.45);
  } else if (expression === "Dịu dàng" || expression === "Long lánh") {
    drawBrows(c, "female", 5, -0.25);
  } else {
    drawBrows(c, build, style === 1 ? 8 : 2);
  }

  // Expressive cute mouths placed at golden chibi MOUTH_Y.
  if (expression === "Cười xạ thủ") {
    c.beginPath();
    c.roundRect(194, MOUTH_Y - 8, 124, 38, 16);
    c.fillStyle = "#fffefa";
    c.fill();
    stroke(c, 4.5, LIPS);
    c.stroke();
    c.fillStyle = LIPS;
    c.fillRect(196, MOUTH_Y + 10, 120, 2.5);
  } else if (anime === "luffy") {
    c.beginPath();
    c.moveTo(182, MOUTH_Y - 12);
    c.quadraticCurveTo(256, MOUTH_Y + 4, 330, MOUTH_Y - 12);
    c.quadraticCurveTo(256, MOUTH_Y + 62, 182, MOUTH_Y - 12);
    c.fillStyle = "#fffefa";
    c.fill();
    stroke(c, 4.5, INK);
    c.stroke();
  } else if (anime === "sasuke" || anime === "zoro") {
    stroke(c, 5.2, SOFT_INK);
    c.beginPath();
    c.moveTo(232, MOUTH_Y + 2);
    c.quadraticCurveTo(256, MOUTH_Y + (anime === "zoro" ? -2 : 1), 282, MOUTH_Y - (anime === "zoro" ? 7 : 1));
    c.stroke();
  } else if (expression === "Mèo con") {
    catMouth(c);
  } else if (expression === "Long lánh") {
    openMouth(c, 26, 24, false, true);
  } else if (expression === "Ngầu lòi") {
    stroke(c, 5.0, SOFT_INK);
    c.beginPath();
    c.moveTo(232, MOUTH_Y + 4);
    c.quadraticCurveTo(258, MOUTH_Y + 6, 282, MOUTH_Y - 6);
    c.stroke();
  } else if (expression === "Dịu dàng") {
    smile(c, 22, 10, true);
  } else if (style === 1) {
    // Cute round surprised "o".
    ellipse(c, 256, MOUTH_Y + 4, 13, 15, LIPS);
    ellipse(c, 256, MOUTH_Y + 4, 8, 9.5, "#8d3444");
  } else if (style === 2) {
    openMouth(c, 26, 22, false, true);
  } else if (style === 3) {
    smile(c, 16, 5, female);
  } else if (style === 4) {
    openMouth(c, 24, 21, false, true);
  } else if (style === 5) {
    openMouth(c, 32, 28, true, true);
  } else {
    smile(c, female ? 22 : 26, female ? 11 : 12, female);
  }
  return canvas;
}

// A handful of textures shared by every doll on the page; kept for the page's lifetime.
const cache = new Map<string, T.Texture>();
function faceTexture(style: number, mood: Mood, build: BodyBuild, minimalNose: boolean) {
  const key = `${style}:${mood}:${build}:${minimalNose ? 1 : 0}`;
  let texture = cache.get(key);
  if (!texture) {
    texture = new T.CanvasTexture(paint(style, mood, build, minimalNose));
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
  const material = new T.MeshStandardMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new T.Mesh(faceShell(doll), material);
  mesh.renderOrder = 1;

  let style = 0;
  let build: BodyBuild = "male";
  let minimalNose = false;
  let mood: Mood = "calm";
  let nextBlink = 2 + Math.random() * 3;
  let blinkLeft = 0;
  let scaredLeft = 0;
  const show = (next: Mood) => {
    if (material.map && next === mood) return;
    // Only the first map changes the shader; swapping textures later needs no recompile.
    if (!material.map) material.needsUpdate = true;
    mood = next;
    material.map = faceTexture(style, mood, build, minimalNose);
  };
  show("calm");

  return {
    mesh,
    setStyle(next: number, nextBuild: BodyBuild = "male", nextMinimalNose = false) {
      style = next;
      build = nextBuild;
      minimalNose = nextMinimalNose;
      material.map = faceTexture(style, mood, build, minimalNose);
    },
    /** `falling` comes from the drawn pose only; gameplay never sees the face. */
    update(dt: number, falling: boolean, stunned = false) {
      scaredLeft = falling ? SCARED_HOLD : Math.max(0, scaredLeft - dt);
      if (stunned) return show("dizzy");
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
