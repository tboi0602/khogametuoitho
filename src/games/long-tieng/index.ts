import type { GameClientModule } from "@/core/game/client";
import LongTiengGame from "./client/LongTiengGame";

const longTieng: GameClientModule = { Game: LongTiengGame, defaultOptions: null, supportsInPlaceRematch: true };
export default longTieng;
