import type { GameClientModule } from "@/core/game/client";
import ControlOptions, { type TankMazeOptions } from "./client/ControlOptions";
import TankMazeGame from "./client/TankMazeGame";

const tankMaze: GameClientModule<TankMazeOptions> = {
  defaultOptions: { local: ["wasd", "arrows", "mouse"], online: "wasd" },
  Options: ControlOptions,
  Game: TankMazeGame,
};

export default tankMaze;
