export type EliminationCause = "survived" | "shot" | "starved" | "mauled";

export type ActorStats = {
  shots: number;
  catches: number;
  wrongShots: number;
  berries: number;
  kills: number;
  reachedNight: boolean;
  survivedSec: number;
  cause: EliminationCause;
};

export type SeriesCarry = {
  round: number;
  totals: Record<string, number>;
  wins: Record<string, number>;
  lastHunterId?: string;
};

export type PlayerRoundStats = {
  id: string;
  name: string;
  role: "hunter" | "deer";
  alive: boolean;
  cause: EliminationCause;
  shots: number;
  catches: number;
  wrongShots: number;
  berries: number;
  kills: number;
  reachedNight: boolean;
  barricaded: boolean;
  survivedSec: number;
  roundPoints: number;
  totalPoints: number;
  wins: number;
  badge: string | null;
};

export type MatchSummary = {
  round: number;
  mvpId: string | null;
  players: PlayerRoundStats[];
};

export function emptyStats(): ActorStats {
  return {
    shots: 0,
    catches: 0,
    wrongShots: 0,
    berries: 0,
    kills: 0,
    reachedNight: false,
    survivedSec: 0,
    cause: "survived",
  };
}

export function computeRoundPoints(input: {
  role: "hunter" | "deer";
  won: boolean;
  catches: number;
  reachedNight: boolean;
  kills: number;
}): number {
  const winPoints = input.won ? 3 : 0;
  if (input.role === "hunter") return winPoints + input.catches;
  return winPoints + (input.reachedNight ? 1 : 0) + input.kills;
}

function pickBadge(
  p: Omit<PlayerRoundStats, "badge">,
  winner: "hunter" | "herd",
  maxBerries: number,
): string | null {
  if (p.role === "hunter") {
    if (p.catches > 0 && p.wrongShots === 0) return "Thần tiễn";
    if (p.wrongShots >= 3) return "Sát thủ hươu rừng";
    if (p.barricaded && p.alive && winner === "hunter") return "Lá chắn thép";
    if (p.catches >= 2) return "Thợ săn lão luyện";
    return null;
  }
  if (p.kills > 0) return "Ác mộng trăng máu";
  if (p.cause === "starved") return "Thánh đói";
  if (p.reachedNight && p.alive) return "Hươu diễn sâu";
  if (p.berries >= 3 && p.berries === maxBerries) return "Thực thần";
  return null;
}

type ScoringSource = {
  winner: "hunter" | "herd" | null;
  names: Record<string, string>;
  participants: string[];
  series: SeriesCarry | null;
  actors: readonly {
    hunter: boolean;
    target: boolean;
    owner: string | null;
    alive: boolean;
    barricaded: boolean;
    stats: ActorStats;
  }[];
};

export function buildSummary(s: ScoringSource): MatchSummary {
  const winner = s.winner ?? "hunter";
  const round = s.series?.round ?? 1;
  const solo = s.participants.length === 1;
  const rows: Omit<PlayerRoundStats, "badge">[] = [];
  let maxBerries = 0;

  for (let i = 0; i < s.actors.length; i++) {
    const a = s.actors[i];
    if (!a.owner && !(solo && (a.hunter || a.target))) continue;
    const id = a.owner ?? `bot:${i}`;
    const role: "hunter" | "deer" = a.hunter ? "hunter" : "deer";
    const name = a.owner
      ? s.names[a.owner] || (a.hunter ? "Thợ săn" : "Hươu")
      : a.hunter
        ? "Máy · Thợ săn"
        : "Máy · Hươu";
    const won = (role === "hunter") === (winner === "hunter");
    const roundPoints = computeRoundPoints({
      role,
      won,
      catches: a.stats.catches,
      reachedNight: a.stats.reachedNight,
      kills: a.stats.kills,
    });
    const prevPoints = s.series?.totals[id] ?? 0;
    const prevWins = s.series?.wins[id] ?? 0;
    if (a.stats.berries > maxBerries) maxBerries = a.stats.berries;

    rows.push({
      id,
      name,
      role,
      alive: a.alive,
      cause: a.alive ? "survived" : a.stats.cause,
      shots: a.stats.shots,
      catches: a.stats.catches,
      wrongShots: a.stats.wrongShots,
      berries: a.stats.berries,
      kills: a.stats.kills,
      reachedNight: a.stats.reachedNight,
      barricaded: a.barricaded,
      survivedSec: Math.round(a.stats.survivedSec),
      roundPoints,
      totalPoints: prevPoints + roundPoints,
      wins: prevWins + (won ? 1 : 0),
    });
  }

  const players: PlayerRoundStats[] = rows.map((row) => ({
    ...row,
    badge: pickBadge(row, winner, maxBerries),
  }));

  let mvp: PlayerRoundStats | null = null;
  for (const p of players) {
    if (!mvp) {
      mvp = p;
      continue;
    }
    const pWon = (p.role === "hunter") === (winner === "hunter") ? 1 : 0;
    const mWon = (mvp.role === "hunter") === (winner === "hunter") ? 1 : 0;
    const pImpact = p.catches + p.kills;
    const mImpact = mvp.catches + mvp.kills;
    if (
      p.roundPoints > mvp.roundPoints ||
      (p.roundPoints === mvp.roundPoints &&
        (pWon > mWon ||
          (pWon === mWon &&
            (pImpact > mImpact ||
              (pImpact === mImpact && p.survivedSec > mvp.survivedSec)))))
    ) {
      mvp = p;
    }
  }

  players.sort(
    (a, b) =>
      b.totalPoints - a.totalPoints ||
      b.wins - a.wins ||
      b.roundPoints - a.roundPoints ||
      a.name.localeCompare(b.name),
  );

  return {
    round,
    mvpId: mvp && mvp.roundPoints > 0 ? mvp.id : null,
    players,
  };
}

export function exportSeries(
  summary: MatchSummary,
  previous: SeriesCarry | null,
  lastHunterId?: string,
): SeriesCarry {
  const totals: Record<string, number> = { ...(previous?.totals ?? {}) };
  const wins: Record<string, number> = { ...(previous?.wins ?? {}) };
  for (const p of summary.players) {
    totals[p.id] = p.totalPoints;
    wins[p.id] = p.wins;
  }
  return {
    round: summary.round + 1,
    totals,
    wins,
    lastHunterId,
  };
}
