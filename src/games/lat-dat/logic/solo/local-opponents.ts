import type { Player } from "@/core/game/contracts";
import { bombSettings, type SoloConfig } from "../mode";

const neighbors = ["Chú Tư", "Cô Sáu", "Bác Ba", "Cô Năm", "Chú Bảy", "Dì Út", "Chú Hai", "Cậu Tám", "Bác Chín"];
const miners = ["Bắp", "Bơ", "Mít", "Khoai", "Bí", "Mận", "Cam", "Ổi", "Dừa"];

export function localOpponents(config: SoloConfig): Player[] {
  const orchard = config.map === "mango-orchard";
  const bomb = config.map === "bomb-tag";
  // Every bomb needs its own carrier and at least one other player to receive it.
  const count = bomb ? bombSettings(config.bomb).count : orchard ? (config.orchard?.keepers ?? 1) : 1;
  return Array.from({ length: count }, (_, i) => ({
    id: "dummy-" + (i + 1),
    name: orchard ? neighbors[i] : bomb ? miners[i] : config.map === "museum-heist" ? "Cảnh sát" : "Hình nộm",
    seat: i + 1,
  }));
}
