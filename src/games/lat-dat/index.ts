import type { GameClientModule } from "@/core/game/client";
import Game from "./client/Game";
import Customizer from "./client/components/Customizer";
import { defaultOptions, type LatDatOptions } from "./client/options";

export default {
  Game,
  Options: Customizer,
  defaultOptions,
  supportsInPlaceRematch: true,
} satisfies GameClientModule<LatDatOptions>;
