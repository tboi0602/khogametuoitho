export const hitCooldown = 0.35;

export function newHealth(hp = 100) {
  return { hp, immuneUntil: 0, stunnedUntil: 0, lastPush: "", pushedAt: -Infinity, steady: 0 };
}
export type Health = ReturnType<typeof newHealth>;

export function damage(health: Health, amount: number, now: number) {
  if (health.hp <= 0 || amount <= 0 || now < health.immuneUntil) return 0;
  const lost = Math.min(amount, health.hp);
  health.hp -= lost;
  health.immuneUntil = now + hitCooldown;
  return lost;
}

export function pushed(health: Health, by: string, now: number) {
  health.pushedAt = now;
  health.lastPush = by;
  health.steady = 0;
}
