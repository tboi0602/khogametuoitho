import type { GameClientModule } from "@/core/game/client";
import ControlOptions, { type TankMazeOptions } from "./client/ControlOptions";
import TankMazeGame from "./client/TankMazeGame";
import { DEFAULT_RULES, RULES_SCHEMA } from "./logic/settings";

const tankMaze: GameClientModule<TankMazeOptions> = {
  supportsRoundQueue: true,
  defaultOptions: { local: ["wasd", "arrows", "mouse"], online: "wasd" },
  Options: ControlOptions,
  Game: TankMazeGame,
  defaultRulesConfig: DEFAULT_RULES,
  rulesSchema: RULES_SCHEMA,
};

export default tankMaze;
