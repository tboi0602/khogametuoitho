import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { isSurvival } from "../../logic/mode";
import { readBody } from "../../logic/snapshot";
import { items, type ItemKind } from "../../logic/solo/items";
import type { SoloView } from "../../logic/solo/snapshot";
import type { SfxBank } from "./sfx";
import type { TrainAmbience } from "./train-ambience";

export type LocalAudioInput = {
  moving: boolean;
  sprint: boolean;
  crouch: boolean;
  jump: boolean;
  left: boolean;
  right: boolean;
};

type FighterState = {
  out: boolean;
  stunned: boolean;
  left?: number;
  right?: number;
};

const HEAVY_SWING = new Set<ItemKind>([
  "hammer",
  "doubleAxe",
  "axe",
  "mallet",
  "mace",
  "spear",
  "trident",
  "longsword",
  "boulder",
  "crate",
  "shield",
  "paddle",
  "shovel",
]);

/**
 * Observes `SoloView` snapshots and local inputs each frame, firing all match sound effects
 * cleanly without polluting simulation rules or network snapshots.
 */
export function createSoloAudioDriver(sfx: SfxBank, playerId: string, train?: TrainAmbience | null) {
  let round = 0;
  let phase: SoloView["phase"] | null = null;
  let remaining = -1;
  let lastHitKey = 0;
  let sealedCount = -1;
  let delivery = -1;
  let packed = 0;
  let museumSwapped = -1;
  let museumDetected = -1;
  let museumJailed = -1;
  let museumArrests = -1;
  let museumExitOpen = false;
  let museumEscapePhase = "none";
  let museumPanicLeft = 0;
  let lastPanicPing = -10;
  let museumHasKey: boolean | null = null;
  let museumUvOn: boolean | null = null;
  let lastBombBlastId = 0;
  let lastBombBeepAt = -10;
  const bombHolders = new Map<number, string>();
  let prevJump = false;
  let prevGrab = false;
  let stepAccum = 0;
  let lastSwingAt = -1;
  let prevPelvisY: number | null = null;
  let prevPelvisPos: { x: number; y: number; z: number } | null = null;
  let airborne = false;
  let peakDrop = 0;
  const fighters = new Map<string, FighterState>();
  const weaponKinds = new Map<number, ItemKind>();
  const prevWeaponPos = new Map<number, { x: number; y: number; z: number }>();

  function resetRound(v: SoloView) {
    round = v.round;
    lastHitKey = 0;
    sealedCount = v.sealed.length;
    delivery = v.delivery?.time ?? 0;
    packed = 0;
    museumSwapped = v.museum?.swapped ?? -1;
    museumDetected = v.museum ? v.museum.artworks.filter((a) => a.detected).length : -1;
    museumJailed = v.museum?.jailed.length ?? -1;
    museumArrests = v.museum?.carries.length ?? -1;
    museumExitOpen = !!v.museum?.exitOpen;
    museumEscapePhase = v.museum?.escapePhase ?? "none";
    museumPanicLeft = v.museum?.panicLeft ?? 0;
    lastPanicPing = -10;
    museumHasKey = v.museum?.self ? v.museum.self.hasKey : null;
    museumUvOn = v.museum?.self ? v.museum.self.uvOn : null;
    if (v.bombTag) sfx.preloadQuarry();
    lastBombBlastId = 0;
    lastBombBeepAt = -10;
    bombHolders.clear();
    stepAccum = 0;
    airborne = false;
    peakDrop = 0;
    prevPelvisY = null;
    prevPelvisPos = null;
    fighters.clear();
    weaponKinds.clear();
    prevWeaponPos.clear();
  }

  function findWeaponKindNear(v: SoloView, point: { x: number; y: number; z: number }): ItemKind | undefined {
    let best: ItemKind | undefined;
    let bestD2 = 9; // within 3m (accounts for oversized 3.2m weapons)
    for (const w of v.weapons) {
      const p = readBody(w.b, 0);
      const d2 = (p.x - point.x) ** 2 + (p.y - point.y) ** 2 + (p.z - point.z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = w.kind;
      }
    }
    return best;
  }

  return {
    onThrow(v: SoloView | null) {
      if (!v) return;
      const me = v.fighters.find((f) => f.id === playerId && !f.out);
      const heldId = me?.next ?? me?.left ?? me?.right;
      const kind = heldId !== undefined ? weaponKinds.get(heldId) : undefined;
      sfx.throwItem(kind);
    },

    onEscape() {
      sfx.escape();
    },

    update(v: SoloView, input: LocalAudioInput, dt: number, nowSec: number) {
      if (round !== v.round) resetRound(v);

      for (const w of v.weapons) weaponKinds.set(w.id, w.kind);

      // 1. Round phase transitions & countdown pips.
      if (v.phase === "countdown") {
        if (v.remaining > 0 && v.remaining <= 3 && v.remaining !== remaining) {
          sfx.countdown(v.remaining);
        }
        remaining = v.remaining;
      } else {
        remaining = -1;
      }
      if (phase !== null && phase !== v.phase) {
        const won = v.museum
          ? (v.museum.winnerTeam === "thieves" && v.museum.self?.role === "thief") ||
            (v.museum.winnerTeam === "police" && v.museum.self?.role === "police")
          : v.winner === playerId;
        if (v.phase === "fight" && phase === "countdown") {
          sfx.go();
          if (v.map === "coal-express") train?.whistle();
        } else if (v.phase === "result") {
          sfx.roundWin(won);
        } else if (v.phase === "done") {
          sfx.matchWin(won);
          if (v.map === "coal-express") train?.brakeHiss();
        }
      }
      phase = v.phase;

      // 2. Shattered glass display cases (Tủ kính).
      if (sealedCount >= 0 && v.sealed.length < sealedCount) {
        sfx.glassBreak();
      }
      sealedCount = v.sealed.length;

      // 3. Coal delivery score (Chuyến Tàu Than).
      if (v.delivery && v.delivery.time > delivery) {
        if (delivery >= 0) {
          sfx.coalScore();
          train?.flare();
        }
        delivery = v.delivery.time;
      }

      // 4. Locate local player for spatial distance & movement SFX.
      const me = v.fighters.find((f) => f.id === playerId);
      const myPos = me && !me.out && me.b.length ? readBody(me.b, PART_INDEX.pelvis) : null;
      if (v.orchard) {
        const count = me?.fruit?.filter(Boolean).length ?? 0;
        if (count > packed) sfx.uiPop();
        packed = count;
        const unload = v.orchard.delivery;
        if (unload && unload.time > delivery) {
          delivery = unload.time;
          if (unload.id === playerId) sfx.coalScore();
        }
      }
      if (v.museum) {
        const m = v.museum;
        if (museumSwapped >= 0 && m.swapped > museumSwapped) sfx.paintPaste();
        museumSwapped = m.swapped;

        const detected = m.artworks.filter((a) => a.detected).length;
        if (museumDetected >= 0 && detected > museumDetected) sfx.fakeAlert();
        museumDetected = detected;

        if (museumJailed >= 0 && m.jailed.length > museumJailed) sfx.jailClang();
        else if (museumJailed >= 0 && m.jailed.length < museumJailed) sfx.keySteal();
        museumJailed = m.jailed.length;

        if (museumArrests >= 0 && m.carries.length > museumArrests) {
          sfx.grab();
          sfx.jump();
        }
        museumArrests = m.carries.length;

        if (!museumExitOpen && m.exitOpen) sfx.exitOpen();
        museumExitOpen = m.exitOpen;

        if (museumEscapePhase !== "driving" && m.escapePhase === "driving") {
          sfx.coalScore();
          sfx.exitOpen();
        }
        museumEscapePhase = m.escapePhase;

        // Ring loud Museum Panic Alarm when Police wrongly arrests an innocent NPC!
        if (m.panicLeft > 0 && (museumPanicLeft === 0 || nowSec - lastPanicPing >= 2.8)) {
          sfx.fakeAlert();
          lastPanicPing = nowSec;
        }
        museumPanicLeft = m.panicLeft;

        if (m.self) {
          if (museumHasKey !== null && m.self.role === "thief" && m.self.hasKey && !museumHasKey) {
            sfx.keySteal();
          }
          museumHasKey = m.self.hasKey;

          if (museumUvOn !== null && m.self.role === "police" && m.self.uvOn !== museumUvOn) {
            sfx.uvToggle(m.self.uvOn);
          }
          museumUvOn = m.self.uvOn;
        }
      }

      // 4b. Train soundscape & distance-attenuated furnace fire on Coal Express.
      if (train) {
        const onTrain = v.map === "coal-express";
        train.update(dt, {
          active: onTrain,
          moving: onTrain && v.phase === "fight",
          listener: myPos,
        });
      }

      // 5. Combat impacts & explosions.
      for (const hit of v.hits) {
        if (hit.key <= lastHitKey) continue;
        lastHitKey = hit.key;
        let gainScale = 1;
        if (myPos && hit.target !== playerId) {
          const dist = Math.hypot(hit.point.x - myPos.x, hit.point.y - myPos.y, hit.point.z - myPos.z);
          gainScale = Math.max(0.24, Math.min(1, 1.15 / (1 + dist / 14)));
        }
        if (hit.blast) {
          sfx.explosion(hit.blast, gainScale);
        } else {
          const kind = findWeaponKindNear(v, hit.point);
          sfx.hit(kind, hit.kick, gainScale);
        }
      }

      // 6. Fighter state diffs: KO ring-outs, stuns, and weapon pickups.
      for (const f of v.fighters) {
        const prev = fighters.get(f.id);
        if (prev) {
          if (!prev.out && f.out && !v.bombTag) sfx.ko(f.id === playerId);
          if (f.id === playerId && !prev.stunned && f.stunned) sfx.stun();
          if (f.id === playerId) {
            const newL = f.left !== undefined && f.left !== prev.left ? f.left : undefined;
            const newR = f.right !== undefined && f.right !== prev.right ? f.right : undefined;
            const picked = newL ?? newR;
            if (picked !== undefined) sfx.pickup(weaponKinds.get(picked));
          }
        }
        fighters.set(f.id, { out: !!f.out, stunned: f.stunned, left: f.left, right: f.right });
      }

      // 7. Local movement & weapon-swing audio cues.
      const playable = v.phase === "fight" || (isSurvival(v.map) && (v.phase === "result" || v.phase === "done"));
      if (playable && me && !me.out && myPos) {
        if (input.jump && !prevJump && !airborne) {
          sfx.jump();
          airborne = true;
          peakDrop = 0;
        }
        const grabbing = input.left || input.right;
        if (grabbing && !prevGrab && me.left === undefined && me.right === undefined) {
          sfx.grab();
        }
        prevJump = input.jump;
        prevGrab = grabbing;

        if (prevPelvisY !== null && dt > 0) {
          const vy = (myPos.y - prevPelvisY) / dt;
          if (vy < -1.4) {
            airborne = true;
            peakDrop = Math.max(peakDrop, -vy);
          } else if (airborne && Math.abs(vy) < 0.7 && peakDrop > 2.2) {
            sfx.land(peakDrop / 4.2);
            airborne = false;
            peakDrop = 0;
          } else if (airborne && Math.abs(vy) < 0.35 && !input.jump) {
            airborne = false;
            peakDrop = 0;
          }
        }
        prevPelvisY = myPos.y;

        // Footsteps proportional to horizontal movement speed while grounded.
        if (prevPelvisPos && dt > 0 && !airborne && input.moving) {
          const speed = Math.hypot(myPos.x - prevPelvisPos.x, myPos.z - prevPelvisPos.z) / dt;
          if (speed > 0.65) {
            const cadence = input.crouch ? 2.6 : input.sprint ? 5.2 : 3.7;
            stepAccum += dt * cadence;
            if (stepAccum >= 1) {
              stepAccum -= 1;
              sfx.step(input.sprint, input.crouch);
            }
          }
        } else {
          stepAccum = Math.min(stepAccum, 0.5);
        }
        prevPelvisPos = myPos;

        // Weapon swing whoosh when the held weapon whips rapidly through the air.
        const heldId = me.next ?? me.left ?? me.right;
        if (heldId !== undefined && dt > 0) {
          const w = v.weapons.find((item) => item.id === heldId);
          if (w) {
            const wp = readBody(w.b, 0);
            const old = prevWeaponPos.get(heldId);
            if (old) {
              const wSpeed = Math.hypot(wp.x - old.x, wp.y - old.y, wp.z - old.z) / dt;
              const size = items[w.kind].size;
              const longWeapon = Math.max(...size) >= 1.5;
              const threshold = longWeapon ? 4.4 : 5.4;
              if (wSpeed > threshold && nowSec - lastSwingAt > 0.28) {
                lastSwingAt = nowSec;
                sfx.swing(HEAVY_SWING.has(w.kind));
              }
            }
            prevWeaponPos.set(heldId, wp);
          }
        }
      } else {
        prevJump = false;
        prevGrab = false;
        prevPelvisY = null;
        prevPelvisPos = null;
        airborne = false;
      }

      // Bomb Tag audio cues: distinct digital C4 beep, snappy pass zip, and explosion blast
      if (v.bombTag && v.phase === "fight") {
        let maxUrgency = -1;
        for (const bomb of v.bombTag.bombs) {
          const prevHolder = bombHolders.get(bomb.id);
          if (prevHolder && prevHolder !== bomb.holder) {
            sfx.bombPass();
          }
          bombHolders.set(bomb.id, bomb.holder);
          if (bomb.urgency > maxUrgency) maxUrgency = bomb.urgency;
        }
        if (maxUrgency >= 0) {
          const interval = Math.max(0.14, 0.72 - maxUrgency * 0.58);
          if (v.seconds - lastBombBeepAt >= interval) {
            lastBombBeepAt = v.seconds;
            sfx.bombTick(maxUrgency);
          }
        }
      }
      // A final explosion and the podium can arrive in the very same snapshot.
      // Play one impact at the nearest distance even when nine timers expire at once.
      if (v.bombTag) {
        let volume = 0;
        for (const blast of v.bombTag.blasts) {
          if (blast.id <= lastBombBlastId) continue;
          lastBombBlastId = blast.id;
          if (v.seconds - blast.time > 0.6) continue;
          const [x, y, z] = blast.at;
          const distance = myPos ? Math.hypot(x - myPos.x, y - myPos.y, z - myPos.z) : 0;
          volume = Math.max(volume, Math.max(0.32, 1 / (1 + distance / 20)));
        }
        if (volume) sfx.bombBlast(volume);
      }
    },
  };
}
