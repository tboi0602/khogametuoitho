import { classify, groupRanks, rank, subsets, type Card, type Combo } from "./cards";
import type { Settings, White } from "./settings";

export function whiteWin(hand: Card[], first: boolean, settings: Settings) {
  if (settings.white === "off") return null;
  const groups = groupRanks(hand);
  const run = (start: number, count: number) => groups.slice(start, start + count).every((group) => group.length >= 2);
  const conditions: Record<White, boolean> = {
    dragon: groups.slice(0, 12).every((group) => group.length > 0),
    fourTwos: groups[12].length === 4,
    sixPairs: groups.reduce((sum, group) => sum + Math.floor(group.length / 2), 0) >= 6,
    fiveInRow: groups.slice(0, 8).some((_, start) => run(start, 5)),
    spadeRun: hand.includes(0) && run(0, 4),
    fourThrees: first && groups[0].length === 4,
  };
  return settings.priority.find((key) => conditions[key]) ?? null;
}

export function chopPoints(combo: Combo, rules: Settings) {
  if (combo.kind === "threePairs") return rules.chopThree;
  if (combo.kind === "fourPairs") return rules.chopFour;
  if (combo.kind === "quad") return rules.chopQuad;
  return combo.cards.reduce((sum, card) => sum + (card % 4 < 2 ? rules.chopBlack : rules.chopRed), 0);
}

export type Rot = { label: string; points: number };

export function leftovers(hand: Card[], rules: Settings): Rot[] {
  const candidates = Array.from({ length: hand.length }, () => [] as { mask: number; penalty: Rot }[]);
  for (const { mask, cards } of subsets(hand)) {
    if (![1, 4, 6, 8].includes(cards.length)) continue;
    const kind = classify(cards)?.kind;
    let penalty: Rot;
    if (kind === "single" && rank(cards[0]) === 12) {
      penalty = cards[0] % 4 < 2 ? { label: "2 đen", points: rules.rotBlack } : { label: "2 đỏ", points: rules.rotRed };
    } else if (kind === "quad") penalty = { label: "Tứ quý", points: rules.rotQuad };
    else if (kind === "fourPairs") penalty = { label: "Bốn đôi thông", points: rules.rotFour };
    else if (kind === "threePairs") penalty = { label: "Ba đôi thông", points: rules.rotThree };
    else continue;
    candidates[31 - Math.clz32(mask & -mask)].push({ mask, penalty });
  }

  const memo = new Map<number, { score: number; items: Rot[] }>([[0, { score: 0, items: [] }]]);
  function best(mask: number): { score: number; items: Rot[] } {
    const previous = memo.get(mask);
    if (previous) return previous;
    const low = mask & -mask;
    let result = best(mask ^ low);
    for (const candidate of candidates[31 - Math.clz32(low)]) {
      if ((mask & candidate.mask) !== candidate.mask) continue;
      const remaining = best(mask ^ candidate.mask);
      const score = remaining.score + candidate.penalty.points;
      if (score > result.score) result = { score, items: [candidate.penalty, ...remaining.items] };
    }
    memo.set(mask, result);
    return result;
  }
  return best((1 << hand.length) - 1).items;
}
