import type { GameClientModule } from "@/core/game/client";
import CaroGame from "./client/CaroGame";
import type { CaroOptions } from "./logic/types";

const caro: GameClientModule<CaroOptions> = { Game: CaroGame, defaultOptions: { winLength: 5 } };
export default caro;
