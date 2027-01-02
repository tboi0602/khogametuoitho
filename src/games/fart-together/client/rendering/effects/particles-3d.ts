import * as T from "three";
import type { FartTogetherView } from "../../../logic/types";
import { WORLD_SCALE } from "../lighting";

type Puff3D = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  grow: number;
  age: number;
  life: number;
  color: T.Color;
};

type Ring3D = {
  mesh: T.Mesh;
  mat: T.MeshBasicMaterial;
  age: number;
  life: number;
  maxScale: number;
};

type ComicPopup3D = {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  age: number;
  life: number;
};

export type Effects3D = {
  group: T.Group;
  shake(): number;
  reset(matchId: string): void;
  update(view: FartTogetherView, dt: number, animate: boolean): void;
  drawOverlay(
    ctx: CanvasRenderingContext2D,
    camera: T.PerspectiveCamera,
    view: FartTogetherView,
    localPlayerId: string,
    width: number,
    height: number,
  ): void;
  dispose(): void;
};

const MAX_PUFFS = 220;
const DUMMY = new T.Object3D();
const PROJ = new T.Vector3();

export function createEffects3D(): Effects3D {
  const group = new T.Group();
  let matchId = "";
  let lastEventId = 0;
  let shakeVal = 0;

  const puffs: Puff3D[] = [];
  const rings: Ring3D[] = [];
  const popups: ComicPopup3D[] = [];

  const puffGeo = new T.IcosahedronGeometry(1, 2);
  const puffMat = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0.0, transparent: true, opacity: 0.82 });
  const puffInst = new T.InstancedMesh(puffGeo, puffMat, MAX_PUFFS);
  puffInst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  puffInst.frustumCulled = false;
  puffInst.count = 0;
  group.add(puffInst);

  const ringGeo = new T.RingGeometry(0.8, 1.0, 28);
  ringGeo.rotateX(-Math.PI / 2);

  const spawnPuff = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    radius: number,
    grow: number,
    life: number,
    hex: string,
  ) => {
    if (puffs.length >= MAX_PUFFS) puffs.shift();
    puffs.push({ x, y, z, vx, vy, vz, radius, grow, age: 0, life, color: new T.Color(hex) });
  };

  const spawnRing = (x: number, z: number, maxScale: number, hex: string, life: number) => {
    const mat = new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide });
    const mesh = new T.Mesh(ringGeo, mat);
    mesh.position.set(x, 0.2, z);
    mesh.scale.set(0.6, 1, 0.6);
    group.add(mesh);
    rings.push({ mesh, mat, age: 0, life, maxScale });
  };

  const clearAll = () => {
    puffs.length = 0;
    popups.length = 0;
    for (const r of rings) {
      group.remove(r.mesh);
      r.mat.dispose();
    }
    rings.length = 0;
    puffInst.count = 0;
    shakeVal = 0;
  };

  return {
    group,
    shake: () => shakeVal,
    reset(nextMatchId) {
      matchId = nextMatchId;
      lastEventId = 0;
      clearAll();
    },
    update(view, dt, animate) {
      if (view.matchId !== matchId) {
        matchId = view.matchId;
        lastEventId = view.events.at(-1)?.id ?? 0;
        clearAll();
      }

      shakeVal = Math.max(0, shakeVal - dt * 3.4);

      for (const ev of view.events) {
        if (ev.id <= lastEventId) continue;
        lastEventId = ev.id;
        if (!animate) continue;
        const ex = ev.x * WORLD_SCALE;
        const ez = ev.y * WORLD_SCALE;

        switch (ev.kind) {
          case "fart": {
            const ang = ev.angle ?? 0;
            const turbo = (ev.intensity ?? 1) > 1.1;
            for (let i = 0; i < 6; i++) {
              const sp = (Math.random() - 0.5) * 0.7;
              const spd = 2.6 + Math.random() * 4.4;
              spawnPuff(
                ex,
                0.95 + Math.random() * 0.3,
                ez,
                Math.cos(ang + sp) * spd,
                0.6 + Math.random() * 1.4,
                Math.sin(ang + sp) * spd,
                0.24 + Math.random() * 0.18,
                0.72,
                0.42 + Math.random() * 0.22,
                turbo ? (i % 2 === 0 ? "#ff7b00" : "#ffd000") : i % 2 === 0 ? "#a3e635" : "#d9f99d",
              );
            }
            break;
          }
          case "sync":
            shakeVal = Math.min(1, shakeVal + 0.55);
            spawnRing(ex, ez, 5.8, "#facc15", 0.52);
            popups.push({ x: ex, y: 2.8, z: ez, text: "ĐỒNG BỘ!", color: "#fde047", age: 0, life: 1.05 });
            break;
          case "poop":
            shakeVal = Math.min(1, shakeVal + 0.4);
            popups.push({ x: ex, y: 2.4, z: ez, text: "BẸT!!", color: "#b45309", age: 0, life: 1.15 });
            for (let i = 0; i < 6; i++) {
              const a = Math.random() * Math.PI * 2;
              spawnPuff(ex, 0.9, ez, Math.cos(a) * 2.2, 2.0 + Math.random() * 1.5, Math.sin(a) * 2.2, 0.2, 0.25, 0.55, "#78350f");
            }
            break;
          case "slap":
            shakeVal = Math.min(1, shakeVal + 0.35);
            spawnRing(ex, ez, 2.4, "#fb7185", 0.34);
            popups.push({ x: ex, y: 2.4, z: ez, text: "BỐP!", color: "#ff4d6d", age: 0, life: 0.85 });
            break;
          case "geyser":
            shakeVal = Math.min(1, shakeVal + 0.65);
            spawnRing(ex, ez, 5.5, "#38bdf8", 0.52);
            popups.push({ x: ex, y: 3.1, z: ez, text: "PHỤT NƯỚC!", color: "#7dd3fc", age: 0, life: 1.0 });
            for (let i = 0; i < 10; i++) {
              const a = Math.random() * Math.PI * 2;
              spawnPuff(ex, 1.2, ez, Math.cos(a) * 3.8, 3.6 + Math.random() * 2.4, Math.sin(a) * 3.8, 0.26, 0.5, 0.55, "#e0f7ff");
            }
            break;
          case "bounce":
            shakeVal = Math.min(1, shakeVal + 0.25 * (ev.intensity ?? 1));
            for (let i = 0; i < 5; i++) {
              const a = Math.random() * Math.PI * 2;
              spawnPuff(ex, 0.45, ez, Math.cos(a) * 3.0, 2.2 + Math.random() * 1.5, Math.sin(a) * 3.0, 0.18, 0.45, 0.38, "#ffffff");
            }
            break;
          case "damage":
          case "croc-bite":
            shakeVal = Math.min(1, shakeVal + 0.85);
            spawnRing(ex, ez, 4.8, "#ef4444", 0.45);
            popups.push({
              x: ex,
              y: 2.8,
              z: ez,
              text: ev.kind === "croc-bite" ? "NGẠM!!" : "Á ĐAU!",
              color: "#ef4444",
              age: 0,
              life: 1.0,
            });
            break;
          case "sink":
            shakeVal = 1;
            spawnRing(ex, ez, 6.5, "#38bdf8", 0.72);
            popups.push({ x: ex, y: 2.6, z: ez, text: "CHÌM BÈ!", color: "#fb7185", age: 0, life: 1.2 });
            break;
          case "checkpoint":
            spawnRing(ex, ez, 6.0, "#22c55e", 0.62);
            popups.push({ x: ex, y: 3.1, z: ez, text: "CHECKPOINT!", color: "#4ade80", age: 0, life: 1.3 });
            break;
          case "chili":
            spawnRing(ex, ez, 5.2, "#ff7b00", 0.5);
            popups.push({ x: ex, y: 2.8, z: ez, text: "TURBO!", color: "#fb923c", age: 0, life: 1.15 });
            break;
          case "win":
            spawnRing(ex, ez, 8.5, "#facc15", 0.95);
            popups.push({ x: ex, y: 3.5, z: ez, text: "VỀ ĐÍCH!!", color: "#fde047", age: 0, life: 1.8 });
            break;
        }
      }

      // Continuous streaming fart puffs while holding!
      if (animate && dt > 0 && view.phase === "playing") {
        const turbo = view.raft.turboTime > 0;
        for (const h of view.hippos) {
          if (h.farting && Math.random() < dt * 32) {
            const rimR = (view.raft.radius + 10) * WORLD_SCALE;
            const px = view.raft.x * WORLD_SCALE + Math.cos(h.worldAngle) * rimR;
            const pz = view.raft.y * WORLD_SCALE + Math.sin(h.worldAngle) * rimR;
            const sp = (Math.random() - 0.5) * 0.5;
            const spd = 2.4 + Math.random() * 3.5;
            spawnPuff(
              px,
              0.92,
              pz,
              Math.cos(h.worldAngle + sp) * spd,
              0.8 + Math.random() * 1.1,
              Math.sin(h.worldAngle + sp) * spd,
              0.2 + Math.random() * 0.16,
              0.72,
              0.4 + Math.random() * 0.22,
              turbo ? "#ff9214" : "#bef264",
            );
          }
        }
        const spd = Math.hypot(view.raft.vx, view.raft.vy);
        if (spd > 95 && Math.random() < dt * 22) {
          const moveAng = Math.atan2(view.raft.vy, view.raft.vx);
          const side = Math.random() < 0.5 ? -1 : 1;
          const a = moveAng + Math.PI + side * (0.65 + Math.random() * 0.45);
          const rr = view.raft.radius * WORLD_SCALE;
          spawnPuff(
            view.raft.x * WORLD_SCALE + Math.cos(a) * rr,
            0.25,
            view.raft.y * WORLD_SCALE + Math.sin(a) * rr,
            Math.cos(a) * 1.4,
            1.4 + Math.random() * 0.8,
            Math.sin(a) * 1.4,
            0.16,
            0.35,
            0.38,
            "#ffffff",
          );
        }
      }

      let aliveCount = 0;
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        if (p.age >= p.life) {
          puffs.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= Math.exp(-3.2 * dt);
        p.vz *= Math.exp(-3.2 * dt);
        p.radius += p.grow * dt;

        const t = p.age / p.life;
        const scale = p.radius * (1 - t * 0.45);
        DUMMY.position.set(p.x, p.y, p.z);
        DUMMY.scale.set(scale, scale, scale);
        DUMMY.rotation.set(p.age * 2, p.age * 1.5, 0);
        DUMMY.updateMatrix();
        puffInst.setMatrixAt(aliveCount, DUMMY.matrix);
        puffInst.setColorAt(aliveCount, p.color);
        aliveCount++;
      }
      puffInst.count = aliveCount;
      puffInst.instanceMatrix.needsUpdate = true;
      if (puffInst.instanceColor) puffInst.instanceColor.needsUpdate = true;

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.age += dt;
        if (r.age >= r.life) {
          group.remove(r.mesh);
          r.mat.dispose();
          rings.splice(i, 1);
          continue;
        }
        const t = r.age / r.life;
        const s = 0.6 + (r.maxScale - 0.6) * (1 - Math.pow(1 - t, 3));
        r.mesh.scale.set(s, 1, s);
        r.mat.opacity = Math.max(0, 0.9 * (1 - t));
      }

      for (let i = popups.length - 1; i >= 0; i--) {
        popups[i].age += dt;
        popups[i].y += 1.6 * dt;
        if (popups[i].age >= popups[i].life) popups.splice(i, 1);
      }
    },
    drawOverlay(ctx, camera, view, localPlayerId, width, height) {
      ctx.clearRect(0, 0, width, height);
      const rimR = view.raft.radius * 0.84 * WORLD_SCALE;

      // Clean outlined Lật Đật-style floating name tags with vertical de-overlap for crowded 4–8p rafts
      const tags: { sx: number; sy: number; label: string; isMe: boolean; gasFrac: number }[] = [];
      for (const h of view.hippos) {
        const wx = view.raft.x * WORLD_SCALE + Math.cos(h.worldAngle) * rimR;
        const wz = view.raft.y * WORLD_SCALE + Math.sin(h.worldAngle) * rimR;
        PROJ.set(wx, 2.38, wz).project(camera);
        if (PROJ.z > 1) continue;
        tags.push({
          sx: (PROJ.x * 0.5 + 0.5) * width,
          sy: (-PROJ.y * 0.5 + 0.5) * height,
          label: h.name.slice(0, 12),
          isMe: h.playerId === localPlayerId,
          gasFrac: view.raft.turboTime > 0 ? 1 : Math.max(0, Math.min(1, h.gas / 100)),
        });
      }
      tags.sort((a, b) => b.sy - a.sy);
      for (let i = 0; i < tags.length; i++) {
        for (let j = 0; j < i; j++) {
          if (Math.abs(tags[i].sx - tags[j].sx) < 76 && Math.abs(tags[i].sy - tags[j].sy) < 24) {
            tags[i].sy = tags[j].sy - 24;
          }
        }
      }
      for (const tag of tags) {
        ctx.save();
        ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(16, 40, 56, 0.92)";
        ctx.strokeText(tag.label, tag.sx, tag.sy - 4);
        ctx.fillStyle = tag.isMe ? "#ffea85" : "#ffffff";
        ctx.fillText(tag.label, tag.sx, tag.sy - 4);

        ctx.fillStyle = "rgba(16, 40, 56, 0.65)";
        ctx.beginPath();
        ctx.roundRect(tag.sx - 18, tag.sy + 6, 36, 4.5, 3);
        ctx.fill();
        ctx.fillStyle = view.raft.turboTime > 0 ? "#fb923c" : tag.gasFrac < 0.25 ? "#ff6b57" : "#52dfaa";
        ctx.beginPath();
        ctx.roundRect(tag.sx - 18, tag.sy + 6, 36 * tag.gasFrac, 4.5, 3);
        ctx.fill();
        ctx.restore();
      }

      for (const pop of popups) {
        PROJ.set(pop.x, pop.y, pop.z).project(camera);
        if (PROJ.z > 1) continue;
        const sx = (PROJ.x * 0.5 + 0.5) * width;
        const sy = (-PROJ.y * 0.5 + 0.5) * height;
        const t = pop.age / pop.life;
        const scale = t < 0.16 ? 0.65 + (t / 0.16) * 0.5 : 1.05;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(scale, scale);
        ctx.globalAlpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
        ctx.font = '900 20px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#102838";
        ctx.strokeText(pop.text, 0, 0);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, 0, 0);
        ctx.restore();
      }
    },
    dispose() {
      clearAll();
      puffGeo.dispose();
      puffMat.dispose();
      ringGeo.dispose();
    },
  };
}
