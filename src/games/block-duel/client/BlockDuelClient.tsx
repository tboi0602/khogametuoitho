"use client";
import type {GameViewProps} from "@/core/game/client";
import BlockDuelGame from "./BlockDuelGame";
import DuelGame from "./versus/DuelGame";
import type {Options} from "./options";
export default function BlockDuelClient(props:GameViewProps<Options>) {
  return props.mode==="local" ? <BlockDuelGame {...props}/> : <DuelGame {...props}/>;
}
