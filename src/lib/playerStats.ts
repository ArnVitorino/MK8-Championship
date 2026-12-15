import type { Championship, Player, RankingEntry, Registration } from '../types';
import { formatTimeShort } from './dateUtils';

export interface SlotBreakdown {
  slot: '20:00' | '21:00' | '23:00';
  label: string;
  races: number;
  totalPoints: number;
  bestScore: number;
  averageScore: number;
}

export interface PlayerBadge {
  id: string;
  emoji: string;
  label: string;
}

export interface PlayerAchievement {
  id: string;
  emoji: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface PlayerStatsSummary {
  player: Player;
  totalRaces: number;
  totalPoints: number;
  bestScore: number;
  averageScore: number;
  wins: number;
  podiums: number;
  slots: SlotBreakdown[];
  badges: PlayerBadge[];
  achievements: PlayerAchievement[];
}

export function computePlayerStats(
  playerId: string,
  championships: Championship[],
  registrations: Registration[],
  players: Player[]
): PlayerStatsSummary | null {
  const player = players.find((p) => p.id === playerId);
  if (!player) return null;

  const champMap = new Map(championships.map((c) => [c.id, c]));
  const playerRegs = registrations.filter(
    (r) => r.player_id === playerId && r.score !== null && r.score !== undefined
  );

  let totalPoints = 0;
  let bestScore = 0;
  let wins = 0;
  let podiums = 0;

  const slotBuckets: Record<'20:00' | '21:00' | '23:00', { races: number; pts: number; best: number }> = {
    '20:00': { races: 0, pts: 0, best: 0 },
    '21:00': { races: 0, pts: 0, best: 0 },
    '23:00': { races: 0, pts: 0, best: 0 },
  };

  for (const reg of playerRegs) {
    const score = reg.score ?? 0;
    totalPoints += score;
    bestScore = Math.max(bestScore, score);

    const champ = champMap.get(reg.championship_id);
    if (champ) {
      const startShort = formatTimeShort(champ.start_time) as '20:00' | '21:00' | '23:00';
      if (startShort in slotBuckets) {
        slotBuckets[startShort].races += 1;
        slotBuckets[startShort].pts += score;
        slotBuckets[startShort].best = Math.max(slotBuckets[startShort].best, score);
      }
    }

    // Posição do piloto naquela corrida específica
    const raceScores = registrations
      .filter((r) => r.championship_id === reg.championship_id && r.score !== null)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    const rankInRace = raceScores.findIndex((r) => r.player_id === playerId) + 1;
    if (rankInRace === 1) wins += 1;
    if (rankInRace >= 1 && rankInRace <= 3) podiums += 1;
  }

  const totalRaces = playerRegs.length;
  const averageScore = totalRaces > 0 ? Math.round((totalPoints / totalRaces) * 10) / 10 : 0;

  const slots: SlotBreakdown[] = [
    {
      slot: '20:00',
      label: '20h às 21h',
      races: slotBuckets['20:00'].races,
      totalPoints: slotBuckets['20:00'].pts,
      bestScore: slotBuckets['20:00'].best,
      averageScore:
        slotBuckets['20:00'].races > 0
          ? Math.round((slotBuckets['20:00'].pts / slotBuckets['20:00'].races) * 10) / 10
          : 0,
    },
    {
      slot: '21:00',
      label: '21h às 22h',
      races: slotBuckets['21:00'].races,
      totalPoints: slotBuckets['21:00'].pts,
      bestScore: slotBuckets['21:00'].best,
      averageScore:
        slotBuckets['21:00'].races > 0
          ? Math.round((slotBuckets['21:00'].pts / slotBuckets['21:00'].races) * 10) / 10
          : 0,
    },
    {
      slot: '23:00',
      label: '23h às 00h',
      races: slotBuckets['23:00'].races,
      totalPoints: slotBuckets['23:00'].pts,
      bestScore: slotBuckets['23:00'].best,
      averageScore:
        slotBuckets['23:00'].races > 0
          ? Math.round((slotBuckets['23:00'].pts / slotBuckets['23:00'].races) * 10) / 10
          : 0,
    },
  ];

  const badges: PlayerBadge[] = [];
  if (wins >= 1) badges.push({ id: 'winner', emoji: '👑', label: 'Vencedor' });
  if (podiums >= 3) badges.push({ id: 'fire', emoji: '🔥', label: 'Em Chamas (3+ Pódios)' });
  if (totalPoints >= 1_000_000) badges.push({ id: 'million', emoji: '💯', label: 'Milionário (1M+)' });
  if (totalRaces >= 10) badges.push({ id: 'veteran', emoji: '⚡', label: 'Veterano (10+ corridas)' });

  const achievements: PlayerAchievement[] = [
    {
      id: 'first-race',
      emoji: '🏁',
      title: 'Primeira Largada',
      description: 'Participou de pelo menos 1 corrida pontuada.',
      unlocked: totalRaces >= 1,
    },
    {
      id: 'first-podium',
      emoji: '🏆',
      title: 'Primeiro Pódio',
      description: 'Terminou no Top 3 de uma corrida.',
      unlocked: podiums >= 1,
    },
    {
      id: 'first-win',
      emoji: '👑',
      title: 'Campeão do Dia',
      description: 'Conquistou o 1º lugar em uma corrida.',
      unlocked: wins >= 1,
    },
    {
      id: 'marathon',
      emoji: '🔥',
      title: 'Maratonista',
      description: 'Completou 10 ou mais corridas.',
      unlocked: totalRaces >= 10,
    },
    {
      id: 'night-owl',
      emoji: '🌙',
      title: 'Corujão das 23h',
      description: 'Correu 3+ vezes no horário das 23h às 00h.',
      unlocked: slotBuckets['23:00'].races >= 3,
    },
    {
      id: 'millionaire',
      emoji: '💯',
      title: 'Milionário',
      description: 'Acumulou 1.000.000+ pontos no total.',
      unlocked: totalPoints >= 1_000_000,
    },
  ];

  return {
    player,
    totalRaces,
    totalPoints,
    bestScore,
    averageScore,
    wins,
    podiums,
    slots,
    badges,
    achievements,
  };
}

export function getQuickRowBadges(entry: RankingEntry): PlayerBadge[] {
  const badges: PlayerBadge[] = [];
  if (entry.position === 1) badges.push({ id: 'leader', emoji: '👑', label: 'Líder do Ranking' });
  if (entry.totalPoints >= 1_000_000) badges.push({ id: 'million', emoji: '💯', label: '1M+ pts' });
  if (entry.racesPlayed >= 5) badges.push({ id: 'fire', emoji: '🔥', label: 'Frequência alta' });
  return badges;
}
