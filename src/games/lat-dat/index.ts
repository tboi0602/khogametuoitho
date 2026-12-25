import type { GameClientModule } from "@/core/game/client";
import { ArenaPicker } from "./client/components/ArenaPicker";
import { soloConfig } from "./logic/mode";
import Game from "./client/Game";
import Preparation from "./client/components/Preparation";
import { parseLook } from "./logic/look";
import Customizer from "./client/components/Customizer";
import { defaultOptions, type LatDatOptions } from "./client/options";

export default {
  Game,
  Preparation,
  parseAppearance: parseLook,
  handlesLoungeAction: true,
  RulesEditor: ArenaPicker,
  rulesSchema: { fields: [], normalize: soloConfig },
  defaultRulesConfig: soloConfig(null),
  freshRules: soloConfig,
  Options: Customizer,
  defaultOptions,
  supportsInPlaceRematch: true,
} satisfies GameClientModule<LatDatOptions>;
