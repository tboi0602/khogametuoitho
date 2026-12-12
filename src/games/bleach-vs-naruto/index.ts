import type { GameClientModule } from "@/core/game/client";
import FightGame from "./client/FightGame";

import { defaultRulesConfig, rulesSchema } from "./logic/match-settings";

export default { Game: FightGame, defaultRulesConfig, rulesSchema, defaultOptions: {} } satisfies GameClientModule;
