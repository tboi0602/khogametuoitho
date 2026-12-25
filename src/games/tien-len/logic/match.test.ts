import { describe, expect, it } from "vitest";
import { beats, classify } from "./cards";
import { applyMove, expire, forfeitSeat, startMatch, type Match } from "./match";
import { leftovers, whiteWin } from "./scoring";
import { normalizeSettings } from "./settings";

const seats = ["An", "Bình", "Chi", "Dũng"].map((name) => ({ id: name, name }));
const settings = normalizeSettings({ white: "off" });

function scenario(hands: number[][]): Match {
  return {
    number: 1, hands, players: seats.slice(0, hands.length), turn: 0, required: null,
    passed: [], places: [], table: null, deadline: 20000, revision: 0,
    chops: hands.map(() => 0), result: null,
  };
}
function play(match: Match, seat: number, cards: number[]) {
  return applyMove(match, seat, { type: "play", cards }, settings, 1000);
}
function pass(match: Match, seat: number) {
  return applyMove(match, seat, { type: "pass" }, settings, 1000);
}

describe("Tiến Lên Miền Nam", () => {
  it("deals distinct cards and requires the lowest dealt card on the first move", () => {
    for (const count of [2, 3, 4]) {
      const match = startMatch(seats.slice(0, count), 1, undefined, settings, 0, () => 0);
      expect(match.hands.every((hand) => hand.length === 13)).toBe(true);
      expect(new Set(match.hands.flat()).size).toBe(count * 13);
      expect(match.required).toBe(count === 4 ? 0 : 1);
      const before = structuredClone(match);
      expect(play(match, match.turn, [match.required! + 1])).toBeTypeOf("string");
      expect(match).toEqual(before);
      expect(expire(match, settings, 20000)).toBe(true);
      expect(match.table?.combo.cards).toEqual([before.required]);
    }
    const next = startMatch(seats, 2, "Chi", settings, 0, () => 0);
    expect(next.turn).toBe(2);
    expect(next.required).toBeNull();
  });

  it("checks lengths, suits, special cuts and excludes 2 from consecutive combinations", () => {
    expect(classify([0, 0])).toBeNull();
    expect(classify([44, 48, 0])).toBeNull();
    expect(classify([40, 41, 44, 45, 48, 49])).toBeNull();
    expect(beats(classify([0, 4, 9])!, classify([1, 5, 8])!)).toBe(true);
    expect(beats(classify([0, 4, 9, 12])!, classify([1, 5, 8])!)).toBe(false);
    expect(beats(classify([0, 1, 4, 5, 8, 9])!, classify([48])!)).toBe(true);
    expect(beats(classify([0, 1, 4, 5, 8, 9])!, classify([48, 49])!)).toBe(false);
    expect(beats(classify([0, 1, 2, 3])!, classify([48, 49])!)).toBe(true);
  });

  it("allows four consecutive pairs to interrupt after passing and transfers chop points", () => {
    const cut = [0, 1, 4, 5, 8, 9, 12, 13];
    const match = scenario([[19, 48, 49], [...cut, 20], [22, 50], [23, 51]]);
    expect(play(match, 0, [48, 49])).toBeNull();
    expect(pass(match, 1)).toBeNull();
    const before = structuredClone(match);
    expect(applyMove(match, 1, { type: "play", cards: cut }, { ...settings, outside: "off" }, 1000)).toBeTypeOf("string");
    expect(match).toEqual(before);
    expect(play(match, 1, cut)).toBeNull();
    expect(match.turn).toBe(2);
    expect(match.passed).toEqual([]);
    expect(match.chops).toEqual([-2, 2, 0, 0]);
    expect(match.revision).toBe(3);
  });

  it("finishes all ranks, skips an empty leader and resets passes when the trick closes", () => {
    const match = scenario([[0], [4], [8, 9], [12, 13]]);
    expect(play(match, 0, [0])).toBeNull();
    expect(match.result).toBeNull();
    for (const seat of [1, 2, 3]) expect(pass(match, seat)).toBeNull();
    expect(match.turn).toBe(1);
    expect(match.passed).toEqual([]);
    expect(match.table).toBeNull();
    expect(pass(match, 1)).toBeTypeOf("string");
    expect(play(match, 1, [4])).toBeNull();
    expect(pass(match, 2)).toBeNull();
    expect(pass(match, 3)).toBeNull();
    expect(play(match, 2, [8, 9])).toBeNull();
    expect(match.result?.rows.map((row) => [row.place, row.delta])).toEqual([[1, 3], [2, 1], [3, -1], [4, -3]]);
  });

  it("passes for whoever let the clock run out, so the round goes back to the leader", () => {
    const match = scenario([[1, 4], [5, 8], [9, 12]]);
    expect(play(match, 0, [1])).toBeNull();
    expire(match, settings, 21000);
    expect(match.passed).toEqual([1]);
    expire(match, settings, 41000);
    expect(match.passed).toEqual([]);
    expect(match.table).toBeNull();
  });

  it("prioritizes simultaneous white wins and records white losses without ranks", () => {
    const rules = normalizeSettings({ priority: ["fourThrees", "fourTwos", "dragon", "sixPairs", "fiveInRow", "spadeRun"] });
    const match = startMatch(seats.slice(0, 2), 1, undefined, rules, 0, (limit) => limit - 1);
    expect(match.result?.white).toBe("fourThrees");
    expect(match.result?.rows.map(({ place, delta }) => [place, delta])).toEqual([[1, 2], [null, -2]]);
    expect(whiteWin([0, 1, 4, 5, 8, 9, 12, 13, 16, 17, 28, 36, 45], true, rules)).toBe("fiveInRow");
    expect(whiteWin([0, 1, 4, 5, 8, 9, 12, 13, 20, 21, 24, 25, 36], true, rules)).toBe("sixPairs");
  });

  it("maximizes configured leftover penalties without charging for the same card twice", () => {
    const hand = [0, 1, 2, 3, 4, 5, 8, 9, 12, 13, 48, 50];
    const rules = normalizeSettings({ rotQuad: 8, rotThree: 5, rotFour: 6 });
    expect(leftovers(hand, rules).map(({ points }) => points).sort((a, b) => a - b)).toEqual([1, 2, 5, 8]);
    const match = scenario([[14], Array.from({ length: 13 }, (_, i) => i)]);
    play(match, 0, [14]);
    expect(match.result?.rows.map(({ points }) => points.cong)).toEqual([2, -2]);
  });
});

it("retains the forfeited hand for penalties and reassigns the mandatory opener",()=>{
  const hand=[0,1,2,3,4,5,6,7,8,9,10,11,51];
  const match=scenario([hand,[18],[13]]);
  match.required=0;
  forfeitSeat(match,0,settings,5000);
  expect(match).toMatchObject({required:13,turn:2,forfeits:[0]});
  expect(play(match,0,[0])).toBeTruthy();
  expect(play(match,2,[13])).toBeNull();
  expect(match.result?.rows.map(r=>r.place)).toEqual([3,2,1]);
  expect(match.result?.rows[0].points.cong).toBe(-settings.shutout);
  expect(match.result?.rows[0].points.rot).toBeLessThan(0);
  expect(match.result?.rows.reduce((sum,r)=>sum+r.delta,0)).toBe(0);
});

it("keeps the active deadline and finished places across two departures",()=>{
  const match=scenario([[1],[2,3],[4],[5]]);
  play(match,0,[1]);
  const deadline=match.deadline;
  forfeitSeat(match,3,settings,5000);
  forfeitSeat(match,3,settings,5050);
  expect(match).toMatchObject({turn:1,deadline,forfeits:[3]});
  forfeitSeat(match,1,settings,6000);
  expect(match.result?.rows.map(r=>r.place)).toEqual([1,3,2,4]);
});
