import { nearestSearch, nearMainGate, searchPlaces } from "../../logic/solo/maps/museum-storage";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import {
  artworkInReach,
  flatDist,
  inDanceFloor,
  inArtworkReach,
  museumSpec,
  nearGetawayTruck,
  nearJailDoor,
  nearWcStallDoor,
  PICKPOCKET_RANGE,
  sameFloor,
  seatInReach,
  type MuseumArtworkPlacement,
} from "../../logic/solo/maps/museum";
import { museumStations, nearStation, withinGrab } from "../../logic/solo/museum/mission";
import type { SoloView } from "../../logic/solo/snapshot";

export type MuseumActionPill = {
  key?: string;
  label: string;
  tone?: "gold" | "green" | "red" | "purple";
};

export type MuseumNotion = {
  items: MuseumActionPill[];
  /** Optional 0..100 progress bar (used ONLY while actively charging key pickpocket near Police). */
  progress?: number;
  progressLabel?: string;
};

export type MuseumAlert = {
  badge: string;
  text: string;
  sub?: string;
  tone: "alert" | "warn" | "info" | "success";
  /** Optional 0..100 depleting bar (e.g. theft alert countdown). */
  progress?: number;
};

export type MuseumObjectPrompt = {
  key: "Q" | "E";
  kind: "search" | "unlockGate" | "nextDrawer" | "roomAction" | "admire" | "doorToggle" | "escape" | "heistStart" | "truckLoad" | "bagAction" | "snatchBag" | "powerCut";
  label: string;
  at: readonly [number, number, number];
  tone: "gold" | "green" | "purple";
  artwork?: number;
};

export type MuseumInteractions = {
  q: MuseumObjectPrompt | null;
  e: MuseumObjectPrompt | null;
};

function artPromptAt(art: MuseumArtworkPlacement): readonly [number, number, number] {
  return [art.at[0], art.at[1] + (art.kind === "painting" ? 1.42 : 1.05), art.at[2]];
}

function findKeyOfficerPos(v: SoloView, p: { x: number; y: number; z: number }): readonly [number, number, number] | null {
  const m = v.museum;
  if (!m) return null;
  for (const id of m.police) {
    if (!m.keyHolders.includes(id)) continue;
    const cop = v.fighters.find((f) => f.id === id && !f.out && f.b.length);
    if (!cop) continue;
    const cp = readBody(cop.b, PART_INDEX.pelvis);
    if (sameFloor(p.y, cp.y) && flatDist(p, cp) <= PICKPOCKET_RANGE) {
      return [cp.x, cp.y + 1.35, cp.z];
    }
  }
  for (const n of m.npcs) {
    if (n.kind !== "officer" || !n.hasKey || !n.b.length) continue;
    const np = readBody(n.b, PART_INDEX.pelvis);
    if (sameFloor(p.y, np.y) && flatDist(p, np) <= PICKPOCKET_RANGE) {
      return [np.x, np.y + 1.35, np.z];
    }
  }
  return null;
}

/**
 * Single source of truth for BOTH 3D world-space key prompts (`museum-labels.ts`) and strict `Q` / `E`
 * keyboard handling (`solo-session.ts`).
 *
 * Guarantees:
 * - A prompt ONLY appears directly above an object when the player is genuinely in exact reach & eligible to interact.
 * - Pressing `Q` ONLY triggers `q`, and pressing `E` ONLY triggers `e` (never triggers a `Q` action via `E`!).
 */
export function museumInteractions(v: SoloView, self: string): MuseumInteractions {
  const m = v.museum;
  const me = v.fighters.find((f) => f.id === self && !f.out && f.b.length);
  if (!m || !m.self || !me || v.phase !== "fight") return { q: null, e: null };
  if (m.self.painting >= 0 || m.self.photoOpen >= 0 || m.self.artifactOpen >= 0) return { q: null, e: null };
  if (m.self.jailed || m.self.heistStage !== "idle" || m.escapePhase !== "none") return { q: null, e: null };
  if (m.carries.some((c) => c.thiefId === self)) return { q: null, e: null };

  const p = readBody(me.b, PART_INDEX.pelvis);
  const spec = museumSpec(m.size);
  const carrying = m.carries.some((c) => c.officerId === self);
  let q: MuseumObjectPrompt | null = null;
  let e: MuseumObjectPrompt | null = null;

  // === Strict Q Actions (Sit/Stand, Dance/Stop, or Thief Admire) ===
  if (!carrying) {
    if (m.self.seatId >= 0) {
      const seat = spec.seats[m.self.seatId];
      if (seat) {
        q = {
          key: "Q",
          kind: "roomAction",
          label: "Đứng dậy",
          at: [seat.at[0], seat.at[1] + 1.25, seat.at[2]],
          tone: "gold",
        };
      }
    } else if (m.self.dancing) {
      q = {
        key: "Q",
        kind: "roomAction",
        label: "Dừng nhảy",
        at: [spec.dance.x, spec.dance.y + 1.45, spec.dance.z],
        tone: "purple",
      };
    } else {
      const seat = seatInReach(p, spec);
      if (seat && !m.occupiedSeats.includes(seat.id)) {
        q = {
          key: "Q",
          kind: "roomAction",
          label: "Ngồi",
          at: [seat.at[0], seat.at[1] + 1.15, seat.at[2]],
          tone: "gold",
        };
      } else if (inDanceFloor(p, spec)) {
        q = {
          key: "Q",
          kind: "roomAction",
          label: "Nhảy",
          at: [spec.dance.x, spec.dance.y + 1.45, spec.dance.z],
          tone: "purple",
        };
      } else if (m.self.role === "thief") {
        if (m.self.admiring >= 0) {
          const art = spec.artworks[m.self.admiring];
          if (art) {
            q = { key: "Q", kind: "admire", label: "Thôi ngắm", at: artPromptAt(art), tone: "gold", artwork: art.id };
          }
        } else {
          const artIdx = artworkInReach(p, spec);
          if (artIdx >= 0) {
            const artSpec = spec.artworks[artIdx];
            const artState = m.artworks[artIdx];
            if (artState && !(artSpec.kind === "artifact" && artState.stolen)) {
              q = { key: "Q", kind: "admire", label: "Ngắm", at: artPromptAt(artSpec), tone: "gold", artwork: artIdx };
            }
          }
        }
      }
    }
  }

  if (m.self.role === "police" && m.self.uvOn) q = null;
  const bag = m.bags.find(b => b.carrier === self);
  const { drops, power } = museumStations(spec);
  if (!carrying && m.self.seatId < 0) {
    if (bag) {
      if (m.self.role === "thief") {
        const dest = drops.find(d => nearStation(p, d));
        if (dest) e = { key: "E", kind: "bagAction", label: "Giao túi", artwork: bag.art,
          at: [dest.x, dest.y + 1.25, dest.z], tone: "green" };
      } else {
        const art = spec.artworks[bag.art];
        if (inArtworkReach(p, art)) e = { key: "E", kind: "bagAction", label: "Trả hiện vật",
          artwork: bag.art, at: artPromptAt(art), tone: "gold" };
      }
    } else {
      let closest = Infinity;
      for (const b of m.bags) {
        const carrier = v.fighters.find(f => b.carrier === f.id) ?? m.npcs.find(n => b.carrier === n.id);
        if (carrier && (m.self.role !== "thief" || m.teammates.includes(b.carrier))) continue;
        const pos = b.at ?? (carrier?.b.length ? readBody(carrier.b, PART_INDEX.pelvis) : null);
        if (!pos || !withinGrab(p, pos) || flatDist(p, pos) >= closest) continue;
        closest = flatDist(p, pos);
        e = { key: "E", kind: carrier ? "snatchBag" : "bagAction", label: carrier ? "Giành túi" : "Nhặt túi",
          artwork: b.art, at: [pos.x, pos.y + (carrier ? 1.5 : 0.9), pos.z], tone: "green" };
      }
    }
  }
  if (e) return { q, e };
  if (m.self.role === "thief" && !m.security.cooldown && nearStation(p, power)) {
    return { q, e: { key: "E", kind: "powerCut", label: "Cắt điện 15 giây",
      at: [power.x, 2.55, power.z], tone: "gold" } };
  }

  if (m.self.role === "thief" && !m.exitOpen && m.self.seatId < 0) {
    if (nearMainGate(spec, p) && m.gate.found && m.swapped >= m.goal) {
      return {q, e: {key: "E", kind: "unlockGate", label: "Mở cổng Nam", tone: "green", at: [0, 2.1, spec.halfD - 0.3]}};
    }
    const index = nearestSearch(spec, p);
    const place = searchPlaces(spec)[index];
    if (place) {
      const at = [place.x, place.y + 1.94, place.z] as const;
      if (place.kind === "cabinet") {
        const bit = 1 << m.self.drawer;
        const opened = m.gate.open[index] & bit;
        const checked = m.gate.checked[index] & bit;
        const label = (opened ? "Đóng" : "Kéo") + " ngăn " + (m.self.drawer + 1) + (checked ? " ✓" : "");
        return {
          q: {key: "Q", kind: "nextDrawer", label: "Đổi ngăn", tone: "purple", at},
          e: {key: "E", kind: "search", label, tone: "gold", at},
        };
      }
      if (!m.gate.found && !m.gate.checked[index]) {
        return {q, e: {key: "E", kind: "search", label: "Tìm ở " + place.name.toLowerCase(), tone: "gold", at}};
      }
    }
  }

  // === Strict E Actions (Getaway Truck Load, WC Stall Door, Prison Gate, Pickpocket Ready, or Steal Artwork/Artifact) ===
  if (m.self.role === "thief" && m.exitOpen && nearGetawayTruck(p, spec)) {
    e = {
      key: "E",
      kind: "truckLoad",
      label: "Chất đồ lên xe",
      at: [spec.truck.x - 0.8, 2.55, spec.truck.z - 1.35],
      tone: "green",
    };
  } else {
    const wcStall = nearWcStallDoor(p, spec);
    if (wcStall >= 0) {
      const st = spec.wc.stalls[wcStall];
      e = {
        key: "E",
        kind: "doorToggle",
        label: m.wcStallOpen[wcStall] ? "Đóng" : "Mở",
        at: [st.doorAt.x, 1.92, st.doorAt.z],
        tone: "gold",
      };
    } else if (nearJailDoor(p, spec)) {
      if (m.self.role === "police") {
        e = {
          key: "E",
          kind: "doorToggle",
          label: m.jailDoorOpen ? "Khoá" : "Mở",
          at: [spec.jail.barsX, 2.35, spec.jail.corridorZ],
          tone: "purple",
        };
      } else if (m.self.role === "thief" && m.self.hasKey && !m.jailDoorOpen) {
        e = {
          key: "E",
          kind: "doorToggle",
          label: "Mở khoá",
          at: [spec.jail.barsX, 2.35, spec.jail.corridorZ],
          tone: "green",
        };
      }
    } else if (m.self.role === "thief") {
      const copPos = !m.self.hasKey && m.self.pickpocketPct >= 100 ? findKeyOfficerPos(v, p) : null;
      if (copPos) {
        e = { key: "E", kind: "escape", label: "Móc chìa", at: copPos, tone: "green" };
      } else {
        const artIdx = artworkInReach(p, spec);
        if (!bag && m.order.includes(artIdx) && !m.artworks[artIdx]?.stolen) {
          e = {
            key: "E",
            kind: "heistStart",
            label: spec.artworks[artIdx].kind === "artifact" ? "Phá khoá" : "Trộm",
            at: artPromptAt(spec.artworks[artIdx]),
            tone: "green",
            artwork: artIdx,
          };
        }
      }
    }
  }

  return { q, e };
}

/**
 * Ultra-concise, location-only top-center Security Alert Bar so Police (and Thieves)
 * immediately see WHERE the heist / panic incident happened without clutter!
 */
export function museumAlert(v: SoloView): MuseumAlert | null {
  const m = v.museum;
  if (!m || !m.self || v.phase !== "fight") return null;
  const { location, left, duration } = m.alert;
  const pct = left > 0 ? Math.max(0, Math.min(100, Math.round((left / Math.max(1, duration)) * 100))) : undefined;

  if (m.escapePhase === "driving") {
    return {
      badge: "TẨU THOÁT",
      tone: m.self.role === "police" ? "alert" : "success",
      text: "Xe tải đang chở kho báu chạy đi!",
      progress: m.escapeProgress,
    };
  }

  if (m.panicLeft > 0) {
    const panicPct = Math.max(0, Math.min(100, Math.round((m.panicLeft / Math.max(1, m.panicDuration)) * 100)));
    return {
      badge: "BÁO ĐỘNG HỖN LOẠN",
      tone: "alert",
      text: `Bắt nhầm khách · Mọi người chạy tán loạn (${m.panicLeft}s)`,
      progress: panicPct,
    };
  }

  if (m.exitOpen) {
    return {
      badge: "CỬA MỞ",
      tone: m.self.role === "police" ? "alert" : "success",
      text: "Cửa Nam · Chạy ra chất đồ lên xe tải!",
      progress: pct,
    };
  }

  if (m.security.report && m.self.role === "police") {
    return { badge: "CAMERA", text: m.security.report, tone: "alert" };
  }

  const freshEvent = m.event && v.seconds - m.event.time < 4.5 ? m.event : null;
  if (freshEvent && freshEvent.alert && freshEvent.text !== location) {
    return {
      badge: "BÁO ĐỘNG",
      tone: "alert",
      text: freshEvent.text,
      progress: pct,
    };
  }

  if (left > 0 && location) {
    return {
      badge: "BÁO ĐỘNG",
      tone: m.self.role === "police" ? "alert" : "warn",
      text: `${location} (${m.swapped}/${m.goal})`,
      progress: pct,
    };
  }

  if (freshEvent) {
    return {
      badge: "THÔNG BÁO",
      tone: "info",
      text: freshEvent.text,
    };
  }

  return null;
}

/** Keep officer controls visible without revealing who is disguised. */
export function museumNotion(v: SoloView, self: string): MuseumNotion | null {
  const m = v.museum;
  const me = v.fighters.find((f) => f.id === self);
  if (!m || !m.self || !me?.b.length || v.phase !== "fight") return null;
  if (m.self.painting >= 0 || m.self.photoOpen >= 0 || m.self.artifactOpen >= 0) return null;
  if (m.carries.some((c) => c.thiefId === self)) return null;

  // 0. Active getaway truck loading progress bar
  if (m.escapePhase === "loading" && m.escapeBy === self) {
    return {
      items: [],
      progress: m.escapeProgress,
      progressLabel: `Đang chất kho báu lên xe tải… ${m.escapeProgress}%`,
    };
  }

  // 1. Active physical artifact-grab or painting-swap animations
  if (m.self.heistStage === "artifact-grab") {
    return { items: [{ label: "Đang lấy cổ vật bỏ vào túi…", tone: "green" }] };
  }
  if (m.self.heistStage === "takeoff") {
    return { items: [{ label: "Bước 3/4 · Đang gỡ tranh thật xuống…", tone: "gold" }] };
  }
  if (m.self.heistStage === "bag") {
    return { items: [{ label: "Bước 3/4 · Đang bỏ tranh vào túi…", tone: "gold" }] };
  }
  if (m.self.heistStage === "hang") {
    return { items: [{ label: "Bước 4/4 · Đang gắn tranh giả lên khung…", tone: "green" }] };
  }

  const bag = m.bags.find(b => b.carrier === self);
  if (m.self.role === "police") {
    if (m.carries.some(c => c.officerId === self)) return { items: [{key: "F", label: "Thả trộm", tone: "gold"}] };
    const items: MuseumActionPill[] = [{ key: "F", label: "Bắt nghi phạm", tone: "gold" }];
    if (!museumInteractions(v, self).q) {
      items.push({ key: "Q", label: (m.self.uvOn ? "Tắt UV" : "Bật UV") + " · Pin " + m.self.uvPct + "%", tone: "purple" });
    }
    if (bag) {
      const art = museumSpec(m.size).artworks[bag.art];
      items.push({label: "Trả " + art.title + " · " + art.room, tone: "gold"});
    }
    return { items };
  }
  if (bag) {
    const p = readBody(me.b, PART_INDEX.pelvis);
    const dest = museumStations(museumSpec(m.size)).drops[p.y > 3 ? 1 : 0];
    return { items: [{ label: "Giao túi · " + dest.name + " · " + Math.round(flatDist(p, dest)) + " m", tone: "green" }, { key: "F", label: "Ném túi" }] };
  }

  // 2. Active pickpocket charging gauge ONLY while charging (0 < pct < 100); once 100%, `[E] Móc chìa` shows on the 3D officer!
  if (m.self.role === "thief" && !m.self.jailed && !m.self.hasKey && m.self.pickpocketPct > 0 && m.self.pickpocketPct < 100) {
    const p = readBody(me.b, PART_INDEX.pelvis);
    if (findKeyOfficerPos(v, p)) {
      return {
        items: [],
        progress: m.self.pickpocketPct,
        progressLabel: `${m.self.pickpocketPct}%`,
      };
    }
  }

  return null;
}

/** Clean HUD: no bottom status clutter in Museum mode. */
export function museumHint(): string {
  return "";
}
