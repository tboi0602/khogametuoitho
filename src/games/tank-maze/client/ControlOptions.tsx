"use client";

import type { GameOptionsProps } from "@/core/game/client";
import { CONTROL_KINDS, CONTROL_SCHEMES, type ControlScheme } from "./controls";
import type { TankCharacter } from "./rendering/characters/tank/characters";

export type TankMazeOptions = { local: ControlScheme[]; online: ControlScheme; localCharacters: TankCharacter[]; character: TankCharacter; takenCharacters?: TankCharacter[] };

function ControlPicker({ value, onChange, label }: { value: ControlScheme; onChange: (next: ControlScheme) => void; label: string }) {
  return <div className="local-player-options" role="group" aria-label={label}>{CONTROL_KINDS.map((kind) => <button key={kind} className="button secondary" aria-pressed={value === kind} onClick={() => onChange(kind)}>{CONTROL_SCHEMES[kind].label}</button>)}</div>;
}

export default function ControlOptions({ online, localPlayers, value, onChange }: GameOptionsProps<TankMazeOptions>) {
  if (online) return <><span className="field"><span>Kiểu điều khiển</span></span><ControlPicker label="Kiểu điều khiển" value={value.online} onChange={(next) => onChange({ ...value, online: next })} /></>;
  return <>{value.local.slice(0, localPlayers).map((scheme, index) => <div key={index}><span className="field"><span>Điều khiển P{index + 1}</span></span><ControlPicker label={`Điều khiển P${index + 1}`} value={scheme} onChange={(next) => {
    // Swap with whoever had it so two players never share one control scheme.
    const local = [...value.local]; const other = local.indexOf(next);
    if (other >= 0) local[other] = local[index];
    local[index] = next;
    onChange({ ...value, local });
  }} /></div>)}</>;
}
