"use client";

import type { GameViewProps } from "@/core/game/client";
import { normalizeSettings } from "../logic/settings";
import RelayGame from "./relay/RelayGame";
import VeDoanTuGame from "./VeDoanTuGame";

/** Both modes share the room, word bank, board and gallery, but not the rules. */
export default function GameModes(props: GameViewProps<unknown>) {
  const Mode = normalizeSettings(props.rulesConfig).mode === "relay" ? RelayGame : VeDoanTuGame;
  return <Mode {...props} />;
}
