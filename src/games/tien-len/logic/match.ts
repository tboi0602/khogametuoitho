import { beats, classify, deal, suggest, type Card, type Combo } from "./cards";
import { chopPoints, leftovers, whiteWin, type Rot } from "./scoring";
import type { Settings, White } from "./settings";

export type Seat = { id: string; name: string };
type Points = { rank: number; chop: number; rot: number; cong: number };
export type Result = {
  number: number; winner: string; white: White | null; rot: Rot[];
  rows: (Seat & { place: number | null; points: Points; delta: number })[];
};
export type Match = {
  number: number; players: Seat[]; hands: Card[][]; turn: number; required: Card | null;
  passed: number[]; places: number[]; table: { seat: number; combo: Combo } | null;
  deadline: number; revision: number; chops: number[]; result: Result | null;
};
export type Move = { type: "play"; cards: Card[] } | { type: "pass" };
const rankKeys = {
  2: ["rank21", "rank22"], 3: ["rank31", "rank32", "rank33"], 4: ["rank41", "rank42", "rank43", "rank44"],
} as const;

function finish(match: Match, settings: Settings, white: White | null = null) {
  const { players, places, hands, number, chops } = match;
  const winner = places[0];
  const last = places[places.length - 1];
  const rot = white ? [] : leftovers(hands[last], settings);
  const rotPoints = rot.reduce((sum, penalty) => sum + penalty.points, 0);
  const shutouts = white || settings.cong === "off" ? [] : hands.flatMap((hand, seat) => hand.length === 13 ? [seat] : []);
  const count = players.length as 2 | 3 | 4;
  const rows = players.map((player, seat) => {
    const place = (places.indexOf(seat) + 1) as 1 | 2 | 3 | 4;
    const points: Points = {
      rank: white ? settings.whiteWin * (seat === winner ? count - 1 : -1) : settings[rankKeys[count][place - 1]],
      chop: chops[seat],
      rot: seat === last ? -rotPoints : seat === winner ? rotPoints : 0,
      cong: seat === winner ? settings.shutout * shutouts.length : shutouts.includes(seat) ? -settings.shutout : 0,
    };
    return { ...player, place: white ? seat === winner ? 1 : null : place, points, delta: Object.values(points).reduce((a, b) => a + b, 0) };
  });
  match.result = { number, winner: players[winner].id, white, rot, rows };
  match.deadline = 0;
}

export function startMatch(players: Seat[], number: number, previousWinner: string | undefined, settings: Settings,
  now: number, random: (limit: number) => number): Match {
  const hands = deal(players.length, random);
  const lowest = Math.min(...hands.flat());
  const lowestSeat = hands.findIndex((hand) => hand.includes(lowest));
  const winnerSeat = players.findIndex(({ id }) => id === previousWinner);
  const match: Match = {
    number, players, hands, turn: number === 1 || winnerSeat < 0 ? lowestSeat : winnerSeat,
    required: number === 1 ? lowest : null, passed: [], places: [], table: null,
    deadline: now + settings.seconds * 1000, revision: 0, chops: players.map(() => 0), result: null,
  };
  const white = hands.map((hand) => whiteWin(hand, number === 1, settings));
  for (const rule of settings.priority) {
    const seat = Array.from({ length: players.length }, (_, offset) => (match.turn + offset) % players.length)
      .find((index) => white[index] === rule);
    if (seat === undefined) continue;
    match.places.push(seat);
    finish(match, settings, rule);
    break;
  }
  return match;
}

function nextSeat(match: Match, from: number, eligible: (seat: number) => boolean) {
  for (let offset = 1; offset < match.players.length; offset++) {
    const seat = (from + offset) % match.players.length;
    if (eligible(seat)) return seat;
  }
  return -1;
}

export function checkMove(match: Match, seat: number, move: Move, settings: Settings): Combo | string | null {
  if (match.result || !match.hands[seat]?.length) return "Bạn không còn lượt đánh trong ván này.";
  const inTurn = seat === match.turn && !match.passed.includes(seat);
  if (move.type === "pass") {
    if (!inTurn) return "Chưa đến lượt bạn.";
    return match.table ? null : "Người mở vòng phải đánh bài.";
  }
  const combo = classify(move.cards);
  if (!combo || !move.cards.every((card) => match.hands[seat].includes(card))) return "Hãy chọn một tổ hợp hợp lệ từ bài của bạn.";
  if (!inTurn && !(settings.outside === "on" && combo.kind === "fourPairs" && match.table && match.table.seat !== seat)) {
    return "Chưa đến lượt bạn hoặc bạn đã bỏ vòng.";
  }
  if (match.required !== null && !move.cards.includes(match.required)) return "Nước mở màn phải chứa lá bài nhỏ nhất đã chia.";
  if (match.table && !beats(combo, match.table.combo)) return "Bài đã chọn không chặn được bài trên bàn.";
  return combo;
}

export function applyMove(match: Match, seat: number, move: Move, settings: Settings, now: number): string | null {
  const combo = checkMove(match, seat, move, settings);
  if (typeof combo === "string") return combo;
  if (combo) {
    const target = match.table;
    if (target && target.combo.kind !== combo.kind) {
      const points = chopPoints(target.combo, settings);
      match.chops[seat] += points;
      match.chops[target.seat] -= points;
    }
    match.hands[seat] = match.hands[seat].filter((card) => !combo.cards.includes(card));
    match.table = { seat, combo };
    match.required = null;
    // A legal interruption reactivates only its author.
    match.passed = match.passed.filter((player) => player !== seat);
    if (!match.hands[seat].length) match.places.push(seat);
  } else {
    match.passed.push(seat);
  }
  match.revision++;
  if (match.places.length === match.players.length - 1) {
    match.places.push(match.hands.findIndex((hand) => hand.length));
    finish(match, settings);
    return null;
  }
  const leader = match.table!.seat;
  const next = nextSeat(match, seat, (player) => player !== leader && match.hands[player].length > 0 && !match.passed.includes(player));
  if (next < 0) {
    match.table = null;
    match.passed = [];
    match.turn = match.hands[leader].length ? leader : nextSeat(match, leader, (player) => match.hands[player].length > 0);
  } else {
    match.turn = next;
  }
  match.deadline = now + settings.seconds * 1000;
  return null;
}

export function expire(match: Match, settings: Settings, now: number, connected: boolean) {
  if (match.result || now < match.deadline) return false;
  const table = match.table?.combo ?? null;
  const cards = table && connected ? [] : suggest(match.hands[match.turn], table, match.required);
  applyMove(match, match.turn, cards.length ? { type: "play", cards } : { type: "pass" }, settings, now);
  return true;
}
