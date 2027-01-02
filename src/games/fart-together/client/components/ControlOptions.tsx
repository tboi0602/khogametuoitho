"use client";

import type { GameOptionsProps } from "@/core/game/client";
import { CONTROL_KINDS, CONTROL_SCHEMES, type ControlScheme } from "../controls/input";
import s from "./course-picker.module.css";

export type FartTogetherOptions = {
  local: ControlScheme[];
  online: ControlScheme;
};

export const DEFAULT_OPTIONS: FartTogetherOptions = {
  local: ["wasd", "arrows", "ijkl", "vgbn"],
  online: "wasd",
};

function SchemePicker({
  value,
  onChange,
  label,
}: {
  value: ControlScheme;
  onChange: (next: ControlScheme) => void;
  label: string;
}) {
  return (
    <div className={s.pillGroup} role="group" aria-label={label}>
      {CONTROL_KINDS.map((kind) => (
        <button key={kind} type="button" aria-pressed={value === kind} onClick={() => onChange(kind)}>
          {CONTROL_SCHEMES[kind].label}
        </button>
      ))}
    </div>
  );
}

export default function ControlOptions({ online, localPlayers, value, onChange }: GameOptionsProps<FartTogetherOptions>) {
  if (online || localPlayers <= 1) {
    return (
      <div className={s.controlRow}>
        <span className={s.ruleLabel}>Phím điều khiển</span>
        <SchemePicker
          label="Phím điều khiển"
          value={value.online}
          onChange={(next) => onChange({ ...value, online: next })}
        />
      </div>
    );
  }
  return (
    <div className={s.controlStack}>
      {value.local.slice(0, localPlayers).map((scheme, index) => (
        <div key={index} className={s.controlRow}>
          <span className={s.ruleLabel}>Người chơi {index + 1}</span>
          <SchemePicker
            label={`Điều khiển Người chơi ${index + 1}`}
            value={scheme}
            onChange={(next) => {
              const local = [...value.local];
              const other = local.indexOf(next);
              if (other >= 0) local[other] = local[index];
              local[index] = next;
              onChange({ ...value, local });
            }}
          />
        </div>
      ))}
    </div>
  );
}
