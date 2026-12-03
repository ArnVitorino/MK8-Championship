import type { Championship, Player, RankingEntry, Registration } from '../types';
import { formatDateBR, formatTimeShort } from './dateUtils';

export function computeRanking(
  championships: Championship[],
  registrations: Registration[],
  players: Player[],
  startKey: string,
  endKey: string
): RankingEntry[] {
  const validChampionshipIds = new Set(
    championships
      .filter((c) => c.race_date >= startKey && c.race_date <= endKey)
      .map((c) => c.id)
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
  }));
}

export function buildWhatsAppListText(
  championship: Championship,
  registrations: Registration[],
  players: Player[],
  appUrl?: string
): string {
  const playerMap = new Map(players.map((p) => [p.id, p.name]));
  const sorted = [...registrations].sort((a, b) => a.slot_position - b.slot_position);
  const mainGrid = sorted.filter((r) => !r.is_waitlist);
  const waitlist = sorted.filter((r) => r.is_waitlist);

  const lines: string[] = [
    `🏁 *${championship.title}*`,
    `📅 ${formatDateBR(championship.race_date)}`,
    `⏰ ${formatTimeShort(championship.start_time)} às ${formatTimeShort(championship.end_time)}`,
    `🎮 Vagas: ${mainGrid.length}/${championship.max_players}`,
    '',
    '*GRID PRINCIPAL:*',
  ];

  for (let slot = 1; slot <= championship.max_players; slot++) {
    const reg = mainGrid.find((r) => r.slot_position === slot);
    if (reg) {
      const name = playerMap.get(reg.player_id) ?? reg.player_name_snapshot;
      const pts = reg.score !== null ? ` — *${reg.score} pts*` : '';
      lines.push(`${slot}. 🔒 ${name}${pts}`);
    } else {
      lines.push(`${slot}. _[Vaga Livre]_`);
    }
  }

  if (waitlist.length > 0) {
    lines.push('', '*⏳ LISTA DE ESPERA:*');
    waitlist.forEach((reg, idx) => {
      const name = playerMap.get(reg.player_id) ?? reg.player_name_snapshot;
      lines.push(`${idx + 1}. ${name}`);
    });
  }

  const targetUrl =
    appUrl ||
    (typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://mk8championship.vercel.app');

  lines.push(
    '',
    '📲 Se cadastre pelo link ou pelo app caso você tenha baixado:',
    targetUrl
  );

  return lines.join('\n');
}
