// The live HUD can be as short as two players or fill the height in landscape.
export function orchardBoardInset(canvas: HTMLCanvasElement) {
  const board = canvas.parentElement?.querySelector<HTMLElement>("[data-fighter-board]");
  if (!board) return () => 8;
  const top = board.offsetTop - canvas.offsetTop;
  const bottom = top + board.offsetHeight;
  const right = board.offsetLeft + board.offsetWidth - canvas.offsetLeft;
  return (y: number) => (y > top - 16 && y < bottom + 18 ? right + 8 : 8);
}
