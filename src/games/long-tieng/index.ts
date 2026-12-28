import type { GameClientModule } from "@/core/game/client";
import LongTiengGame from "./client/LongTiengGame";

// The game shows the host's "Về sảnh · Cấu hình" in its own header, clear of the step bar.
const longTieng: GameClientModule = { Game: LongTiengGame, defaultOptions: null, supportsInPlaceRematch: true, handlesLoungeAction: true };
export default longTieng;
