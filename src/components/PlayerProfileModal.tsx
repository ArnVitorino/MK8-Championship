import { Award, Clock, Trophy, X } from 'lucide-react';
import type { PlayerStatsSummary } from '../lib/playerStats';
import { getCharacterMeta } from '../lib/characters';

interface PlayerProfileModalProps {
  stats: PlayerStatsSummary;
  onClose: () => void;
}

export function PlayerProfileModal({ stats, onClose }: PlayerProfileModalProps) {
  const charMeta = getCharacterMeta(stats.player.favorite_character);
  const unlockedCount = stats.achievements.filter((a) => a.unlocked).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/85 p-3 backdrop-blur-sm sm:p-4">
      <div className="mk-card max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border-[#00D2FF]/50 p-5 text-[#F8FAFC] sm:p-6">
        {/* Cabeçalho do Piloto */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num rounded bg-[#00D2FF]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#00D2FF]">
                Perfil do Piloto
              </span>
              {charMeta && (
                <span className="rounded bg-[#151E32] px-2 py-0.5 text-xs font-semibold text-[#F8FAFC]">
                  {charMeta.emoji} {charMeta.name}
                </span>
              )}
            </div>
            <h3 className="mt-1.5 font-arcade text-2xl text-[#F8FAFC]">{stats.player.name}</h3>
            {stats.badges.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {stats.badges.map((b) => (
                  <span
                    key={b.id}
                    className="inline-flex items-center gap-1 rounded-md border border-[#293552] bg-[#151E32] px-2 py-0.5 text-[11px] font-semibold text-[#FACC15]"
                  >
                    <span>{b.emoji}</span>
                    <span>{b.label}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#151E32] hover:text-[#F8FAFC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cards de Estatísticas Gerais */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-lg border border-[#293552] bg-[#151E32]/85 p-3">
            <p className="text-[11px] font-semibold text-[#94A3B8]">Corridas</p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[#F8FAFC]">
              {stats.totalRaces}
            </p>
          </div>
          <div className="rounded-lg border border-[#293552] bg-[#151E32]/85 p-3">
            <p className="text-[11px] font-semibold text-[#94A3B8]">Vitórias / Pódios</p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[#FACC15]">
              {stats.wins} / {stats.podiums}
            </p>
          </div>
          <div className="rounded-lg border border-[#293552] bg-[#151E32]/85 p-3">
            <p className="text-[11px] font-semibold text-[#94A3B8]">Melhor Dia</p>
            <p className="font-mono-num mt-1 truncate text-base font-bold text-[#00D2FF]">
              {stats.bestScore.toLocaleString('pt-BR')}
            </p>
          </div>
          <div className="rounded-lg border border-[#293552] bg-[#151E32]/85 p-3">
            <p className="text-[11px] font-semibold text-[#94A3B8]">Total Geral</p>
            <p className="font-mono-num mt-1 truncate text-base font-bold text-[#00D2FF]">
              {stats.totalPoints.toLocaleString('pt-BR')}
            </p>
          </div>
        </div>

        {/* Desempenho por Horário */}
        <div className="mt-5">
          <h4 className="mb-2 flex items-center gap-1.5 font-mono-num text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
            <Clock className="h-3.5 w-3.5 text-[#00D2FF]" />
            Desempenho por Horário
          </h4>
          <div className="grid gap-2 sm:grid-cols-3">
            {stats.slots.map((s) => (
              <div
                key={s.slot}
                className="rounded-lg border border-[#293552] bg-[#090D16]/75 p-3 text-xs"
              >
                <p className="font-bold text-[#00D2FF]">{s.label}</p>
                <p className="mt-1 text-[#94A3B8]">
                  Corridas: <strong className="text-[#F8FAFC]">{s.races}</strong>
                </p>
                <p className="text-[#94A3B8]">
                  Pontos:{' '}
                  <strong className="font-mono-num text-[#F8FAFC]">
                    {s.totalPoints.toLocaleString('pt-BR')}
                  </strong>
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Conquistas da Temporada */}
        <div className="mt-5">
          <h4 className="mb-2 flex items-center justify-between font-mono-num text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5 text-[#FACC15]" />
              Conquistas da Temporada
            </span>
            <span className="text-[#00D2FF]">
              {unlockedCount}/{stats.achievements.length}
            </span>
          </h4>
          <div className="grid gap-2 sm:grid-cols-2">
            {stats.achievements.map((ach) => (
              <div
                key={ach.id}
                className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition ${
                  ach.unlocked
                    ? 'border-[#FACC15]/40 bg-[#FACC15]/10 text-[#F8FAFC]'
                    : 'border-[#293552] bg-[#090D16]/50 text-[#94A3B8] opacity-55'
                }`}
              >
                <span className="text-lg leading-none">{ach.emoji}</span>
                <div className="min-w-0">
                  <p className="font-bold">{ach.title}</p>
                  <p className="text-[11px] text-[#94A3B8]">{ach.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#00D2FF] px-4 py-2.5 text-sm font-bold text-[#090D16]"
        >
          <Trophy className="h-4 w-4" />
          Fechar Perfil
        </button>
      </div>
    </div>
  );
}
