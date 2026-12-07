import type {GameClientModule} from "@/core/game/client";
import BlockDuelGame from "./client/BlockDuelClient";
import ControlOptions from "./client/ControlOptions";
import {DEFAULT_OPTIONS,type Options} from "./client/options";
const blockDuel:GameClientModule<Options> = {Game:BlockDuelGame,Options:ControlOptions,defaultOptions:DEFAULT_OPTIONS};
export default blockDuel;
