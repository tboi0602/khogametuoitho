export type Card = number;
export const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
export const SUITS = ["♠", "♣", "♦", "♥"];
export const rank = (card: Card) => Math.floor(card / 4);
export const isCard = (value: unknown): value is Card =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 52;

export function deal(count: number, random: (limit: number) => number): Card[][] {
  const deck = Array.from({ length: 52 }, (_, index) => index);
  for (let index = deck.length - 1; index > 0; index--) {
    const other = random(index + 1);
    [deck[index], deck[other]] = [deck[other], deck[index]];
  }
  return Array.from({ length: count }, (_, seat) =>
    deck.slice(seat * 13, (seat + 1) * 13).sort((a, b) => a - b));
}

export const COMBOS = {
  single: "Bài lẻ", pair: "Đôi", triple: "Sám cô", straight: "Sảnh",
  threePairs: "Ba đôi thông", fourPairs: "Bốn đôi thông", quad: "Tứ quý",
};
export type Combo = { kind: keyof typeof COMBOS; cards: Card[]; high: Card };

export function groupRanks(cards: readonly Card[]) {
  const groups = Array.from({ length: 13 }, () => [] as Card[]);
  for (const card of cards) groups[rank(card)].push(card);
  return groups;
}

export function classify(cards: readonly Card[]): Combo | null {
  if (!cards.length || cards.length > 13 || !cards.every(isCard) || new Set(cards).size !== cards.length) return null;
  const sorted = [...cards].sort((a, b) => a - b);
  const high = sorted[sorted.length - 1];
  const groups = groupRanks(sorted).filter((group) => group.length);
  const count = sorted.length;
  let kind: Combo["kind"];
  if (groups.length === 1) {
    kind = (["single", "pair", "triple", "quad"] as const)[count - 1];
  } else {
    if (rank(high) === 12 || rank(high) - rank(sorted[0]) !== groups.length - 1) return null;
    if (count >= 3 && count === groups.length) kind = "straight";
    else if ((count === 6 || count === 8) && groups.every((group) => group.length === 2)) {
      kind = count === 6 ? "threePairs" : "fourPairs";
    } else return null;
  }
  return { kind, cards: sorted, high };
}

export function beats(play: Combo, table: Combo) {
  if (play.kind === table.kind) return play.cards.length === table.cards.length && play.high > table.high;
  const singleTwo = table.kind === "single" && rank(table.high) === 12;
  const pairTwos = table.kind === "pair" && rank(table.high) === 12;
  if (play.kind === "threePairs") return singleTwo;
  if (play.kind === "quad") return singleTwo || pairTwos || table.kind === "threePairs";
  return play.kind === "fourPairs" && (singleTwo || pairTwos || table.kind === "threePairs" || table.kind === "quad");
}

// Enumerating at most 8191 subsets also covers every possible choice of suits.
export function* subsets(hand: readonly Card[]) {
  for (let mask = 1; mask < 1 << hand.length; mask++) {
    yield { mask, cards: hand.filter((_, index) => mask & (1 << index)) };
  }
}

export function suggest(hand: readonly Card[], table: Combo | null, required: Card | null, outside = false) {
  if (!table) return hand.length ? [required ?? Math.min(...hand)] : [];
  let best: Combo | null = null;
  for (const { cards } of subsets(hand)) {
    if (outside && cards.length !== 8) continue;
    const combo = classify(cards);
    if (!combo || (outside && combo.kind !== "fourPairs") || !beats(combo, table)) continue;
    if (!best || (combo.kind === table.kind && best.kind !== table.kind) ||
        ((combo.kind === table.kind) === (best.kind === table.kind) &&
          (cards.length < best.cards.length || (cards.length === best.cards.length && combo.high < best.high)))) best = combo;
  }
  return best?.cards ?? [];
}
