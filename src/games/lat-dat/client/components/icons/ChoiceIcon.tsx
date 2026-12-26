import { FaceIcon, HairIcon, NoseIcon } from "./appearance-icons";
import { adventureCut, adventureTop, extraHat, salonStyle } from "../../../logic/look";
import { AdventureCutIcon, AdventureTopIcon } from "./adventure-icons";
import { GlassesIcon, SalonIcon, StreetHatIcon } from "./extra-icons";
import { HatIcon } from "./hat-icons";
import { CutIcon, OutfitIcon } from "./garment-icons";

export type ChoiceKey = "style" | "face" | "nose" | "hat" | "outfit" | "cut" | "glasses";
type Palette = { skin: string; hair: string; shirt: string; pants: string };

/** Dispatches a wardrobe choice to its lightweight flat 2D SVG icon. */
export function ChoiceIcon({ category, index, colors }: { category: ChoiceKey; index: number; colors: Palette }) {
  switch (category) {
    case "style": {
      const salon = salonStyle(index);
      return salon ? <SalonIcon style={salon} hair={colors.hair} skin={colors.skin} /> : <HairIcon index={index} colors={colors} />;
    }
    case "face":
      return <FaceIcon index={index} colors={colors} />;
    case "nose":
      return <NoseIcon index={index} colors={colors} />;
    case "glasses":
      return <GlassesIcon index={index} />;
    case "hat": {
      const extra = extraHat(index);
      return extra ? <StreetHatIcon hat={extra} shirt={colors.shirt} /> : <HatIcon index={index} colors={colors} />;
    }
    case "outfit": {
      const style = adventureTop(index);
      return style ? <AdventureTopIcon style={style} color={colors.shirt}/> : <OutfitIcon index={index} colors={colors} />;
    }
    case "cut": {
      const style = adventureCut(index);
      return style ? <AdventureCutIcon style={style} color={colors.pants}/> : <CutIcon index={index} colors={colors} />;
    }
  }
}
