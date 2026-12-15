import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock, Copy, Crown, ImageDown, Search, Trophy } from 'lucide-react';
import type { Championship, Player, RankingSlotFilter, Registration } from '../types';
import { getMonthRange, getWeekRange } from '../lib/dateUtils';
import {
  buildWhatsAppRankingText,
  computeRanking,
  filterChampionshipsByPeriodAndSlot,
  RANKING_SLOT_OPTIONS,
} from '../lib/ranking';
import { getCharacterMeta } from '../lib/characters';
import { downloadPodiumCardPng } from '../lib/podiumCard';
import { computePlayerStats, getQuickRowBadges } from '../lib/playerStats';
import { PlayerProfileModal } from './PlayerProfileModal';

interface RankingViewProps {
  mode: 'weekly' | 'monthly';
  championships: Championship[];
  registrations: Registration[];
  players: Player[];
}

export function RankingView({
  mode,
  championships,
  registrations,
  players,
}: RankingViewProps) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [slotFilter, setSlotFilter] = useState<RankingSlotFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const selectedPlayerStats = useMemo(() => {
    if (!selectedPlayerId) return null;
    return computePlayerStats(selectedPlayerId, championships, registrations, players);
  }, [selectedPlayerId, championships, registrations, players]);

  const period = useMemo(() => {
    const now = new Date();
    if (mode === 'weekly') {
      const ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() + weekOffset * 7);
      return getWeekRange(ref);
    }
    const targetMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    return getMonthRange(targetMonth.getFullYear(), targetMonth.getMonth());
  }, [mode, weekOffset, monthOffset]);

  const previousPeriod = useMemo(() => {
    const now = new Date();
    if (mode === 'weekly') {
      const ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (weekOffset - 1) * 7);
      return getWeekRange(ref);
    }
    const targetMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset - 1, 1);
    return getMonthRange(targetMonth.getFullYear(), targetMonth.getMonth());
  }, [mode, weekOffset, monthOffset]);

  const previousChampion = useMemo(() => {
    const prev = computeRanking(
      championships,
      registrations,
      players,
      previousPeriod.startKey,
      previousPeriod.endKey,
      slotFilter
    );
    return prev[0] ?? null;
  }, [championships, registrations, players, previousPeriod, slotFilter]);

  const ranking = useMemo(
    () =>
      computeRanking(
        championships,
        registrations,
        players,
        period.startKey,
        period.endKey,
        slotFilter
      ),
    [championships, registrations, players, period, slotFilter]
  );

  const filteredRanking = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return ranking;
    return ranking.filter((r) => r.playerName.toLowerCase().includes(q));
  }, [ranking, searchTerm]);

  const periodRacesCount = useMemo(
    () =>
      filterChampionshipsByPeriodAndSlot(
        championships,
        period.startKey,
        period.endKey,
        slotFilter
      ).length,
    [championships, period, slotFilter]
  );

  const activeSlotLabel =
    RANKING_SLOT_OPTIONS.find((opt) => opt.id === slotFilter)?.label ?? 'Geral (Todos)';

  // Ordem visual do Pódio Broadcast: 2º - 1º - 3º no desktop; 1º - 2º - 3º no celular
  const podiumOrder = useMemo(() => {
    const p1 = ranking[0];
    const p2 = ranking[1];
    const p3 = ranking[2];
    const items = [];
    if (p2) {
      items.push({
        entry: p2,
        heightClass: 'order-2 md:order-1 md:pt-4',
        borderClass: 'border-[#CBD5E1]/60',
        rankColor: 'text-[#CBD5E1]',
      });
    }
    if (p1) {
      items.push({
        entry: p1,
        heightClass: 'order-1 md:order-2 md:pt-0',
        borderClass: 'border-[#FACC15]',
        rankColor: 'text-[#FACC15]',
      });
    }
    if (p3) {
      items.push({
        entry: p3,
        heightClass: 'order-3 md:pt-6',
        borderClass: 'border-[#FB923C]/60',
        rankColor: 'text-[#FB923C]',
      });
    }
    return items;
  }, [ranking]);

  const handlePrev = () => {
    if (mode === 'weekly') setWeekOffset((w) => w - 1);
    else setMonthOffset((m) => m - 1);
  };

  const handleNext = () => {
    if (mode === 'weekly') setWeekOffset((w) => w + 1);
    else setMonthOffset((m) => m + 1);
  };

  const handleReset = () => {
    if (mode === 'weekly') setWeekOffset(0);
    else setMonthOffset(0);
  };

  const handleCopyRankingWhatsApp = async () => {
    const text = buildWhatsAppRankingText(mode, slotFilter, period.label, ranking);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors when permission denied
    }
  };

  const handleDownloadCard = async () => {
    if (ranking.length === 0) return;
    setDownloadingCard(true);
    try {
      await downloadPodiumCardPng(mode, slotFilter, period.label, ranking);
    } finally {
      setDownloadingCard(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hero Podium Stage */}
      <section className="mk-card relative overflow-hidden rounded-xl p-4 sm:p-5">
        <img
          src="/images/mk_cup_banner.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />

        <div className="relative z-10 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-mono-num text-xs font-bold uppercase tracking-wider text-[#00D2FF]">
              {mode === 'weekly' ? 'Classificação da Semana (Seg–Dom)' : 'Classificação Mensal'} ·{' '}
              {activeSlotLabel}
            </p>
            <h2 className="font-arcade text-xl text-[#F8FAFC] sm:text-[26px]">
              {mode === 'weekly'
                ? `Ranking Semanal · ${period.label}`
                : `Ranking · ${period.label}`}
            </h2>
            <p className="text-[13px] text-[#94A3B8]">
              Pontuação acumulada lançada diariamente pelo ADM ·{' '}
              <strong className="text-[#F8FAFC]">{periodRacesCount}</strong> campeonatos ·{' '}
              <strong className="text-[#00D2FF]">{ranking.length}</strong> pilotos
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <button
              type="button"
              disabled={ranking.length === 0 || downloadingCard}
              onClick={handleDownloadCard}
              className="mk-btn-arcade inline-flex items-center gap-1.5 rounded-lg border border-[#FACC15]/50 bg-[#FACC15]/15 px-3 py-2 text-xs font-bold text-[#FACC15] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ImageDown className="h-3.5 w-3.5" />
              {downloadingCard ? 'Gerando...' : 'Card Pódio (PNG)'}
            </button>

            <button
              type="button"
              disabled={ranking.length === 0}
              onClick={handleCopyRankingWhatsApp}
              className="mk-btn-arcade inline-flex items-center gap-1.5 rounded-lg bg-[#00D2FF] px-3 py-2 text-xs font-bold text-[#090D16] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copiado!' : 'Copiar WhatsApp'}
            </button>

            <div className="flex items-center gap-1 rounded-lg border border-[#293552] bg-[#090D16]/90 p-1">
              <button
                type="button"
                onClick={handlePrev}
                className="rounded p-1.5 text-[#94A3B8] hover:bg-[#151E32] hover:text-[#F8FAFC]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded px-2.5 py-1 text-xs font-semibold text-[#F8FAFC] hover:bg-[#151E32]"
              >
                {mode === 'weekly' ? 'Semana Atual' : 'Mês Atual'}
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="rounded p-1.5 text-[#94A3B8] hover:bg-[#151E32] hover:text-[#F8FAFC]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Seletor de Recorte por Horário (Geral, 20h, 21h, 23h) */}
        <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2 border-t border-[#293552]/80 pt-3">
          <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <Clock className="h-3.5 w-3.5 text-[#00D2FF]" />
            Horário:
          </span>
          <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-2">
            {RANKING_SLOT_OPTIONS.map((opt) => {
              const isSelected = slotFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSlotFilter(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-[#FF3B30] text-white shadow-sm shadow-[#FF3B30]/30'
                      : 'border border-[#293552] bg-[#090D16]/80 text-[#94A3B8] hover:border-[#00D2FF]/60 hover:text-[#F8FAFC]'
                  }`}
                >
                  <span className="hidden sm:inline">{opt.label}</span>
                  <span className="sm:hidden">{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hall da Fama — Campeão do Período Anterior */}
        {previousChampion && (
          <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FACC15]/35 bg-[#FACC15]/10 px-3.5 py-2 text-xs">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 shrink-0 text-[#FACC15]" />
              <span className="font-bold text-[#FACC15]">Hall da Fama</span>
              <span className="text-[#94A3B8]">({previousPeriod.label}):</span>
              <strong className="text-[#F8FAFC]">
                {getCharacterMeta(previousChampion.favoriteCharacter)?.emoji
                  ? `${getCharacterMeta(previousChampion.favoriteCharacter)!.emoji} `
                  : ''}
                {previousChampion.playerName}
              </strong>
            </div>
            <span className="font-mono-num font-bold text-[#FACC15]">
              {previousChampion.totalPoints.toLocaleString('pt-BR')} pts
            </span>
          </div>
        )}

        {/* Pódio Visual em 3 degraus */}
        {podiumOrder.length > 0 && (
          <div className="relative z-10 mt-4 grid grid-cols-1 items-end gap-3 pt-2 md:grid-cols-3">
            {podiumOrder.map((item) => (
              <div key={item.entry.playerId} className={item.heightClass}>
                <button
                  type="button"
                  onClick={() => setSelectedPlayerId(item.entry.playerId)}
                  className={`flex w-full flex-col gap-1.5 rounded-lg border ${item.borderClass} bg-[#151E32]/90 p-3.5 text-left shadow-lg transition hover:border-[#00D2FF]`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono-num shrink-0 text-[13px] font-bold ${item.rankColor}`}>
                      {item.entry.position}º
                    </span>
                    <span className="font-mono-num truncate text-[13px] font-bold text-[#00D2FF]">
                      {item.entry.totalPoints.toLocaleString('pt-BR')} pts
                    </span>
                  </div>
                  <p className="truncate font-arcade text-[16px] text-[#F8FAFC]">
                    {getCharacterMeta(item.entry.favoriteCharacter)?.emoji && (
                      <span className="mr-1.5">
                        {getCharacterMeta(item.entry.favoriteCharacter)!.emoji}
                      </span>
                    )}
                    {item.entry.playerName}
                  </p>
                  <p className="truncate text-[12px] text-[#94A3B8]">
                    {item.entry.racesPlayed} {item.entry.racesPlayed === 1 ? 'corrida' : 'corridas'} ·
                    Melhor: {item.entry.bestScore.toLocaleString('pt-BR')} pts
                  </p>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {ranking.length === 0 ? (
        <div className="mk-card rounded-xl p-10 text-center">
          <Trophy className="mx-auto h-12 w-12 text-[#94A3B8]" />
          <h3 className="mt-3 font-arcade text-xl text-[#F8FAFC]">
            Nenhuma pontuação lançada neste recorte
          </h3>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Assim que o ADM lançar os pontos diários ({activeSlotLabel}), o ranking será atualizado automaticamente.
          </p>
        </div>
      ) : (
        <section className="mk-card overflow-hidden rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#293552] bg-[#151E32]/60 px-4 py-3.5 sm:px-5">
            <h3 className="font-arcade text-[17px] text-[#F8FAFC]">
              Tabela Oficial · {activeSlotLabel}
            </h3>
            <label className="relative flex w-full items-center sm:w-64">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#94A3B8]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar piloto..."
                className="w-full rounded-lg border border-[#293552] bg-[#090D16] py-1.5 pl-9 pr-3 text-base text-[#F8FAFC] placeholder:text-[#94A3B8] outline-none focus:border-[#00D2FF] sm:text-sm"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-[#293552] bg-[#151E32]/80 text-[12px] text-[#94A3B8]">
                <tr>
                  <th className="w-14 px-3 py-2.5 sm:w-16 sm:px-4">Pos</th>
                  <th className="px-3 py-2.5 sm:px-4">Piloto</th>
                  <th className="px-3 py-2.5 text-center sm:px-4">Corridas</th>
                  <th className="hidden px-4 py-2.5 text-center sm:table-cell">Melhor Dia</th>
                  <th className="hidden px-4 py-2.5 text-center sm:table-cell">Média</th>
                  <th className="px-3 py-2.5 text-right sm:px-4">Pontos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#293552]/60">
                {filteredRanking.map((entry) => {
                  const posColor =
                    entry.position === 1
                      ? 'text-[#FACC15]'
                      : entry.position === 2
                        ? 'text-[#CBD5E1]'
                        : entry.position === 3
                          ? 'text-[#FB923C]'
                          : 'text-[#94A3B8]';

                  return (
                    <tr key={entry.playerId} className="transition-colors hover:bg-[#151E32]/50">
                      <td className={`font-mono-num px-3 py-2.5 text-[13px] font-bold sm:px-4 ${posColor}`}>
                        {entry.position}º
                      </td>
                      <td className="px-3 py-2.5 text-[14px] font-semibold text-[#F8FAFC] sm:px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedPlayerId(entry.playerId)}
                          className="inline-flex items-center gap-1.5 text-left transition hover:text-[#00D2FF]"
                          title="Ver estatísticas e conquistas"
                        >
                          {getCharacterMeta(entry.favoriteCharacter)?.emoji && (
                            <span>{getCharacterMeta(entry.favoriteCharacter)!.emoji}</span>
                          )}
                          <span>{entry.playerName}</span>
                          {getQuickRowBadges(entry).map((b) => (
                            <span key={b.id} title={b.label} className="text-xs">
                              {b.emoji}
                            </span>
                          ))}
                        </button>
                      </td>
                      <td className="font-mono-num px-3 py-2.5 text-center text-[13px] text-[#94A3B8] sm:px-4">
                        {entry.racesPlayed}
                      </td>
                      <td className="font-mono-num hidden whitespace-nowrap px-4 py-2.5 text-center text-[13px] text-[#94A3B8] sm:table-cell">
                        {entry.bestScore.toLocaleString('pt-BR')} pts
                      </td>
                      <td className="font-mono-num hidden whitespace-nowrap px-4 py-2.5 text-center text-[13px] text-[#94A3B8] sm:table-cell">
                        {entry.averageScore.toLocaleString('pt-BR')}
                      </td>
                      <td className="font-mono-num whitespace-nowrap px-3 py-2.5 text-right text-[14px] font-bold text-[#00D2FF] sm:px-4">
                        {entry.totalPoints.toLocaleString('pt-BR')} pts
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selectedPlayerStats && (
        <PlayerProfileModal
          stats={selectedPlayerStats}
          onClose={() => setSelectedPlayerId(null)}
        />
      )}
    </div>
  );
}
