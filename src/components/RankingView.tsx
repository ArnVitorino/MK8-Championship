import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Trophy } from 'lucide-react';
import type { Championship, Player, Registration } from '../types';
import { getMonthRange, getWeekRange } from '../lib/dateUtils';
import { computeRanking } from '../lib/ranking';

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
  const [searchTerm, setSearchTerm] = useState('');

  const period = useMemo(() => {
    const now = new Date();
    if (mode === 'weekly') {
      const ref = new Date(now.getFullYear(), now.getMonth(), now.getDate() + weekOffset * 7);
      return getWeekRange(ref);
    }
    const targetMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    return getMonthRange(targetMonth.getFullYear(), targetMonth.getMonth());
  }, [mode, weekOffset, monthOffset]);

  const ranking = useMemo(
    () => computeRanking(championships, registrations, players, period.startKey, period.endKey),
    [championships, registrations, players, period]
  );

  const filteredRanking = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return ranking;
    return ranking.filter((r) => r.playerName.toLowerCase().includes(q));
  }, [ranking, searchTerm]);

  const periodRacesCount = useMemo(
    () =>
      championships.filter(
        (c) => c.race_date >= period.startKey && c.race_date <= period.endKey
      ).length,
    [championships, period]
  );

  // Ordem visual do Pódio Broadcast: 2º - 1º - 3º
  const podiumOrder = useMemo(() => {
    const p1 = ranking[0];
    const p2 = ranking[1];
    const p3 = ranking[2];
    const items = [];
    if (p2) {
      items.push({
        entry: p2,
        heightClass: 'md:pt-4',
        borderClass: 'border-[#CBD5E1]/60',
        rankColor: 'text-[#CBD5E1]',
      });
    }
    if (p1) {
      items.push({
        entry: p1,
        heightClass: 'md:pt-0',
        borderClass: 'border-[#FACC15]',
        rankColor: 'text-[#FACC15]',
      });
    }
    if (p3) {
      items.push({
        entry: p3,
        heightClass: 'md:pt-6',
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

  return (
    <div className="space-y-5">
      {/* Hero Podium Stage (com banner sutil ao fundo igual ao Stitch) */}
      <section className="mk-card relative overflow-hidden rounded-xl p-5">
        <img
          src="/images/mk_cup_banner.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />

        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono-num text-xs font-bold uppercase tracking-wider text-[#00D2FF]">
              {mode === 'weekly' ? 'Classificação da Semana (Seg–Dom)' : 'Classificação Mensal'}
            </p>
            <h2 className="font-arcade text-2xl text-[#F8FAFC] sm:text-[26px]">
              {mode === 'weekly' ? `Ranking Semanal · ${period.label}` : `Ranking · ${period.label}`}
            </h2>
            <p className="text-[13px] text-[#94A3B8]">
              Pontuação acumulada lançada diariamente pelo ADM ·{' '}
              <strong className="text-[#F8FAFC]">{periodRacesCount}</strong> campeonatos ·{' '}
              <strong className="text-[#00D2FF]">{ranking.length}</strong> pilotos
            </p>
          </div>

          <div className="flex items-center gap-1 self-start rounded-lg border border-[#293552] bg-[#090D16]/90 p-1">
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

        {/* Pódio Visual em 3 degraus (2º - 1º - 3º) */}
        {podiumOrder.length > 0 && (
          <div className="relative z-10 mt-4 grid grid-cols-1 items-end gap-3 pt-2 md:grid-cols-3">
            {podiumOrder.map((item) => (
              <div key={item.entry.playerId} className={item.heightClass}>
                <div
                  className={`flex flex-col gap-1.5 rounded-lg border ${item.borderClass} bg-[#151E32]/90 p-3.5 shadow-lg`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-mono-num text-[13px] font-bold ${item.rankColor}`}>
                      {item.entry.position}º
                    </span>
                    <span className="font-mono-num text-[13px] font-bold text-[#00D2FF]">
                      {item.entry.totalPoints} pts
                    </span>
                  </div>
                  <p className="truncate font-arcade text-[16px] text-[#F8FAFC]">
                    {item.entry.playerName}
                  </p>
                  <p className="text-[12px] text-[#94A3B8]">
                    {item.entry.racesPlayed} {item.entry.racesPlayed === 1 ? 'corrida' : 'corridas'} ·
                    Melhor: {item.entry.bestScore} pts
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {ranking.length === 0 ? (
        <div className="mk-card rounded-xl p-10 text-center">
          <Trophy className="mx-auto h-12 w-12 text-[#94A3B8]" />
          <h3 className="mt-3 font-arcade text-xl text-[#F8FAFC]">
            Nenhuma pontuação lançada neste período
          </h3>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Assim que o ADM lançar os pontos diários dos campeonatos, o ranking será atualizado automaticamente.
          </p>
        </div>
      ) : (
        <section className="mk-card overflow-hidden rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#293552] bg-[#151E32]/60 px-5 py-3.5">
            <h3 className="font-arcade text-[17px] text-[#F8FAFC]">Tabela Oficial</h3>
            <label className="relative flex w-full items-center sm:w-64">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#94A3B8]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar piloto..."
                className="w-full rounded-lg border border-[#293552] bg-[#090D16] py-1.5 pl-9 pr-3 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] outline-none focus:border-[#00D2FF]"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-[#293552] bg-[#151E32]/80 text-[12px] text-[#94A3B8]">
                <tr>
                  <th className="w-16 px-4 py-2.5">Pos</th>
                  <th className="px-4 py-2.5">Piloto</th>
                  <th className="px-4 py-2.5 text-center">Corridas</th>
                  <th className="hidden px-4 py-2.5 text-center sm:table-cell">Melhor Dia</th>
                  <th className="hidden px-4 py-2.5 text-center sm:table-cell">Média</th>
                  <th className="px-4 py-2.5 text-right">Pontos</th>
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
                      <td className={`font-mono-num px-4 py-2.5 text-[13px] font-bold ${posColor}`}>
                        {entry.position}º
                      </td>
                      <td className="px-4 py-2.5 text-[14px] font-semibold text-[#F8FAFC]">
                        {entry.playerName}
                      </td>
                      <td className="font-mono-num px-4 py-2.5 text-center text-[13px] text-[#94A3B8]">
                        {entry.racesPlayed}
                      </td>
                      <td className="font-mono-num hidden px-4 py-2.5 text-center text-[13px] text-[#94A3B8] sm:table-cell">
                        {entry.bestScore} pts
                      </td>
                      <td className="font-mono-num hidden px-4 py-2.5 text-center text-[13px] text-[#94A3B8] sm:table-cell">
                        {entry.averageScore}
                      </td>
                      <td className="font-mono-num px-4 py-2.5 text-right text-[14px] font-bold text-[#00D2FF]">
                        {entry.totalPoints} pts
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
