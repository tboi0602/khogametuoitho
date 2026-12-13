import type { View } from "../logic/rules";

// Eliminated players still share their team's result.
export function wonRound(view: Pick<View, "hunter" | "winner">) {
  return view.winner === (view.hunter ? "hunter" : "herd");
}
