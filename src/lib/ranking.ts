import type { Championship, Player, RankingEntry, RankingSlotFilter, Registration } from '../types';
import { formatDateBR, formatHourTitle, formatTimeShort } from './dateUtils';

export const RANKING_SLOT_OPTIONS: Array<{
  id: RankingSlotFilter;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Geral (Todos)', shortLabel: 'Geral' },
  { id: '20:00', label: '20h às 21h', shortLabel: '20h–21h' },
  { id: '21:00', label: '21h às 22h', shortLabel: '21h–22h' },
  { id: '23:00', label: '23h às 00h', shortLabel: '23h–00h' },
];

export function filterChampionshipsByPeriodAndSlot(
  championships: Championship[],
  startKey: string,
  endKey: string,
  slotFilter: RankingSlotFilter = 'all'
): Championship[] {
  return championships.filter((c) => {
    if (c.race_date < startKey || c.race_date > endKey) return false;
    if (slotFilter !== 'all' && formatTimeShort(c.start_time) !== slotFilter) return false;
    return true;
  });
}

export function computeRanking(
  championships: Championship[],
  registrations: Registration[],
  players: Player[],
  startKey: string,
  endKey: string,
  slotFilter: RankingSlotFilter = 'all'
): RankingEntry[] {
  const validChampionshipIds = new Set(
    filterChampionshipsByPeriodAndSlot(championships, startKey, endKey, slotFilter).map((c) => c.id)
  );

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const stats = new Map<
    string,
    {
      playerId: string;
      playerName: string;
      totalPoints: number;
      racesPlayed: number;
      bestScore: number;
    }
  >();

  for (const reg of registrations) {
    if (!validChampionshipIds.has(reg.championship_id)) continue;
    if (reg.score === null || reg.score === undefined) continue;

    const currentPlayerName = playerMap.get(reg.player_id)?.name ?? reg.player_name_snapshot;
    const existing = stats.get(reg.player_id);

    if (!existing) {
      stats.set(reg.player_id, {
        playerId: reg.player_id,
        playerName: currentPlayerName,
        totalPoints: reg.score,
        racesPlayed: 1,
        bestScore: reg.score,
      });
    } else {
      existing.totalPoints += reg.score;
      existing.racesPlayed += 1;
      existing.bestScore = Math.max(existing.bestScore, reg.score);
      existing.playerName = currentPlayerName;
    }
  }

  const sorted = Array.from(stats.values()).sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
    if (b.racesPlayed !== a.racesPlayed) return b.racesPlayed - a.racesPlayed;
    return a.playerName.localeCompare(b.playerName, 'pt-BR');
  });

  return sorted.map((entry, idx) => ({
    ...entry,
    averageScore: Math.round((entry.totalPoints / entry.racesPlayed) * 10) / 10,
    position: idx + 1,
    favoriteCharacter: playerMap.get(entry.playerId)?.favorite_character ?? null,
  }));
}

function toKeycapNumber(num: number): string {
  return String(num)
    .padStart(2, '0')
    .split('')
    .map((digit) => `${digit}\uFE0F\u20E3`)
    .join('');
}

const FLAG_DIVIDER = '🏁🏁🏁🏁🏁🏁🏁🏁🏁🏁🏁🏁🏁';

export function buildWhatsAppListText(
  championship: Championship,
  registrations: Registration[],
  players: Player[]
): string {
  const playerMap = new Map(players.map((p) => [p.id, p.name]));
  const sorted = [...registrations].sort((a, b) => a.slot_position - b.slot_position);
  const mainGrid = sorted.filter((r) => !r.is_waitlist);
  const waitlist = sorted.filter((r) => r.is_waitlist);

  const hourTitle = formatHourTitle(championship.start_time, championship.end_time);
  const filledCount = String(mainGrid.length).padStart(2, '0');
  const maxCount = String(championship.max_players).padStart(2, '0');

  const lines: string[] = [
    `🏁Nintendo Switch Online ${hourTitle}🏁`,
    FLAG_DIVIDER,
    `📅 ${formatDateBR(championship.race_date)}`,
    `⏰ ${formatTimeShort(championship.start_time)} às ${formatTimeShort(championship.end_time)}`,
    `🎮 Vagas: ${filledCount}/${maxCount}`,
    FLAG_DIVIDER,
  ];

  for (let slot = 1; slot <= championship.max_players; slot++) {
    const reg = mainGrid.find((r) => r.slot_position === slot);
    const numEmoji = toKeycapNumber(slot);
    if (reg) {
      const name = playerMap.get(reg.player_id) ?? reg.player_name_snapshot;
      lines.push(`${numEmoji} 🔒 ${name}`);
    } else {
      lines.push(`${numEmoji} 🔓 [Vaga Livre]`);
    }
  }

  if (waitlist.length > 0) {
    lines.push('', '⏳ *Lista de Espera:*');
    waitlist.forEach((reg, idx) => {
      const name = playerMap.get(reg.player_id) ?? reg.player_name_snapshot;
      lines.push(`${idx + 1}. ${name}`);
    });
  }

  return lines.join('\n');
}

export function buildWhatsAppRankingText(
  mode: 'weekly' | 'monthly',
  slotFilter: RankingSlotFilter,
  periodLabel: string,
  ranking: RankingEntry[]
): string {
  const modeTitle = mode === 'weekly' ? 'Ranking Semanal' : 'Ranking Mensal';
  const slotLabel =
    RANKING_SLOT_OPTIONS.find((opt) => opt.id === slotFilter)?.label ?? 'Geral (Todos)';

  const lines: string[] = [
    `🏆 *${modeTitle} — ${slotLabel}*`,
    `📅 ${periodLabel}`,
    FLAG_DIVIDER,
  ];

  if (ranking.length === 0) {
    lines.push('Nenhuma pontuação lançada neste período.');
    return lines.join('\n');
  }

  for (const entry of ranking) {
    const medal =
      entry.position === 1
        ? '🥇 '
        : entry.position === 2
          ? '🥈 '
          : entry.position === 3
            ? '🥉 '
            : '';
    const ptsFormatted = entry.totalPoints.toLocaleString('pt-BR');
    lines.push(`${medal}${entry.position}º *${entry.playerName}* — ${ptsFormatted} pts`);
  }

  return lines.join('\n');
}
