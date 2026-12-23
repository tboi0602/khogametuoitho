import { memo } from "react";
import {
  Crosshair,
  DoorOpen,
  Eye,
  Footprints,
  Leaf,
  LockKey,
  Megaphone,
  Wind,
} from "@phosphor-icons/react";
import { recovery } from "../../logic/wendigo";
import type { View } from "../../logic/rules";
import styles from "./skills.module.css";

function MouseKeyIcon({ button }: { button: "left" | "right" }) {
  return (
    <svg
      className={styles.mouseIcon}
      width="13"
      height="17"
      viewBox="0 0 14 18"
      fill="none"
      role="img"
      aria-label={button === "left" ? "Chuột trái" : "Chuột phải"}
      data-mouse={button}
    >
      <rect
        x="1"
        y="1"
        width="12"
        height="16"
        rx="5.5"
        fill="#fffcdd14"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      {button === "left" ? (
        <path
          d="M1.6 6.5C1.6 3.5 3.6 1.6 6.6 1.6H7V8.2H1.6V6.5Z"
          fill="#ffdb8b"
        />
      ) : (
        <path
          d="M7 1.6H7.4C10.4 1.6 12.4 3.5 12.4 6.5V8.2H7V1.6Z"
          fill="#ffdb8b"
        />
      )}
      <line x1="7" y1="1.2" x2="7" y2="8.4" stroke="currentColor" strokeWidth="1" />
      <line x1="1.2" y1="8.4" x2="12.8" y2="8.4" stroke="currentColor" strokeWidth="1" />
      <rect x="6.2" y="3.5" width="1.6" height="3.2" rx="0.8" fill="#102424" />
    </svg>
  );
}

type Slot = {
  key: string;
  input: { kind: "key"; text: string } | { kind: "mouse"; button: "left" | "right" };
  label: string;
  meta?: string;
  countdown?: string;
  ratio: number; // 0 = ready, 1 = full cooldown
  state: "ready" | "active" | "hot" | "spent";
  icon: React.ReactNode;
};

export const SkillBar = memo(function SkillBar({
  v,
  zoom,
  atDoor,
  nearBerry,
}: {
  v: View;
  zoom: number;
  atDoor: boolean;
  nearBerry: boolean;
}) {
  const me = v.actors[v.me];
  if (!me?.alive || v.winner || v.change || (v.hunter && v.hide > 0)) return null;

  const slots: Slot[] = [];
  if (v.hunter) {
    if (!v.night) {
      const bowSec = v.bowCooldown * 1.15;
      const bowCooling = bowSec > 0.05;
      slots.push({
        key: "bow",
        input: { kind: "mouse", button: "left" },
        label: "Cung phép",
        meta: v.draw ? "Kéo" : undefined,
        countdown: bowCooling ? bowSec.toFixed(1) : undefined,
        ratio: bowCooling ? v.bowCooldown : 0,
        state: v.draw ? "active" : "ready",
        icon: <Crosshair size={14} weight="duotone" />,
      });
      slots.push({
        key: "scope",
        input: { kind: "mouse", button: "right" },
        label: "Ống nhòm",
        meta: v.aim ? `${zoom}×` : undefined,
        ratio: 0,
        state: v.aim ? "active" : "ready",
        icon: <Eye size={14} weight="duotone" />,
      });
    } else if (v.features.barricade) {
      const active = v.barricade.hp > 0;
      slots.push({
        key: "barricade",
        input: { kind: "key", text: "F" },
        label: "Chốt cửa",
        meta: active
          ? `${v.barricade.hp}/${v.barricade.max}`
          : v.barricade.used
            ? "Hết"
            : v.barricade.canSet
              ? "Chốt ngay"
              : undefined,
        ratio: 0,
        state: active
          ? "hot"
          : v.barricade.used
            ? "spent"
            : v.barricade.canSet
              ? "active"
              : "ready",
        icon: <LockKey size={14} weight="duotone" />,
      });
    }
    if (atDoor) {
      slots.push({
        key: "door",
        input: { kind: "key", text: "E" },
        label: v.barricade.hp > 0 ? "Tháo chốt" : v.open ? "Đóng" : "Mở",
        ratio: 0,
        state: "active",
        icon: <DoorOpen size={14} weight="duotone" />,
      });
    }
  } else if (!v.night) {
    slots.push({
      key: "eat",
      input: { kind: "key", text: "E" },
      label: "Ăn",
      meta: nearBerry ? "Quả" : undefined,
      ratio: 0,
      state: me.eating || nearBerry ? "active" : "ready",
      icon: <Leaf size={14} weight="duotone" />,
    });
    slots.push({
      key: "call",
      input: { kind: "key", text: "Q" },
      label: "Trêu",
      countdown: v.callCooldown > 0 ? `${v.callCooldown}s` : undefined,
      ratio: v.callMax > 0 ? Math.min(1, v.callCooldown / v.callMax) : 0,
      state: "ready",
      icon: <Megaphone size={14} weight="duotone" />,
    });
    slots.push({
      key: "dash",
      input: { kind: "key", text: "R" },
      label: "Xì hơi",
      countdown: v.cooldown > 0 ? `${v.cooldown}s` : undefined,
      ratio: v.dashMax > 0 ? Math.min(1, v.cooldown / v.dashMax) : 0,
      state: "ready",
      icon: <Wind size={14} weight="duotone" />,
    });
    slots.push({
      key: "jump",
      input: { kind: "key", text: "Space" },
      label: "Nhảy",
      ratio: 0,
      state: me.jump > 0 ? "active" : "ready",
      icon: <Footprints size={14} weight="duotone" />,
    });
  } else {
    const ratio = Math.min(1, Math.max(0, v.attackCooldown / recovery));
    const doorBarricaded = atDoor && v.barricade.hp > 0;
    const cooling = v.attackCooldown > 0.04;
    slots.push({
      key: "strike",
      input: { kind: "mouse", button: "left" },
      label: doorBarricaded ? "Phá chốt" : "Vồ",
      meta: doorBarricaded
        ? `${v.barricade.hp}/${v.barricade.max}`
        : !cooling && v.inReach
          ? "Tầm!"
          : undefined,
      countdown: cooling ? v.attackCooldown.toFixed(1) : undefined,
      ratio: cooling ? ratio : 0,
      state: !cooling && (v.inReach || doorBarricaded) ? "hot" : "ready",
      icon: <Crosshair size={14} weight="duotone" />,
    });
    if (atDoor && v.barricade.hp === 0) {
      slots.push({
        key: "door",
        input: { kind: "key", text: "E" },
        label: v.open ? "Đóng" : "Mở",
        ratio: 0,
        state: "active",
        icon: <DoorOpen size={14} weight="duotone" />,
      });
    }
  }

  if (!slots.length) return null;

  return (
    <div className={styles.bar} aria-label="Thanh kỹ năng">
      {slots.map((slot) => {
        const cooling = !!slot.countdown;
        return (
          <div
            key={slot.key}
            className={styles.slot}
            data-state={slot.state}
            data-skill={slot.key}
          >
            <span className={styles.iconBox} data-recharging={cooling}>
              <span className={styles.icon} aria-hidden="true">
                {slot.icon}
              </span>
              {cooling && (
                <>
                  <span
                    className={styles.cdFill}
                    style={{ transform: `scaleY(${slot.ratio})` }}
                    aria-hidden="true"
                  />
                  <span className={styles.cdText}>{slot.countdown}</span>
                </>
              )}
            </span>
            {slot.input.kind === "mouse" ? (
              <MouseKeyIcon button={slot.input.button} />
            ) : (
              <kbd className={styles.keycap}>{slot.input.text}</kbd>
            )}
            <strong>{slot.label}</strong>
            {slot.meta && <small>{slot.meta}</small>}
          </div>
        );
      })}
    </div>
  );
});
