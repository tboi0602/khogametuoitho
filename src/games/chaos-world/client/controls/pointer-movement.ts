const deadZone = 24;
const fullSpeed = 165;
type Point = { x: number; y: number };

export function pointerMovement(target: Point | null, x: number, y: number, facing: number, wasJumping: boolean) {
  if (!target) return { move: 0, aimX: facing, aimY: 0, jump: false, brace: false };
  const dx = target.x - x;
  const dy = target.y - y;
  const distance = Math.hypot(dx, dy);
  const throttle = Math.min(1, Math.max(0, (Math.abs(dx) - deadZone) / (fullSpeed - deadZone)));
  const jump = dy < -(wasJumping ? 40 : 78) && -dy > Math.abs(dx) * (wasJumping ? 0.45 : 0.62);
  const brace = dy > 58 && Math.abs(dx) < 65;
  return {
    move: brace ? 0 : Math.sign(dx) * throttle ** 1.4,
    aimX: distance > 4 ? dx / distance : facing,
    aimY: distance > 4 ? dy / distance : 0,
    jump,
    brace,
  };
}
