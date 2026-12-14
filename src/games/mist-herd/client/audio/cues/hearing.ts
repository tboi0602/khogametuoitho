export const hearing = {
  door: 13,
  eat: 6,
  call: 24,
  dash: 16,
  draw: 9,
  release: 30,
  impact: 19,
  flight: 10,
  roar: 22,
  strike: 16,
};
export function stepRange(hunter: boolean, run: boolean, spirit = false) {
  return hunter || spirit ? (run ? 20 : 12) : run ? 16 : 8;
}
