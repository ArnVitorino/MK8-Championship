import { useMemo, useState } from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, Lock, Trophy } from 'lucide-react';
import type { AdminUser, Championship, Registration } from '../types';
import { formatDateBR, formatTimeShort, getMonthRange, toDateKey } from '../lib/dateUtils';

interface CalendarViewProps {
  championships: Championship[];
  registrations: Registration[];
  adminUser: AdminUser | null;
  onSelectSession: (dateKey: string, championshipId: string) => void;
  onGenerateSchedule: () => Promise<void>;
}

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export function CalendarView({
  championships,
  registrations,
  adminUser,
  onSelectSession,
  onGenerateSchedule,
}: CalendarViewProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [generating, setGenerating] = useState(false);

  const monthInfo = useMemo(() => getMonthRange(year, month), [year, month]);
  const todayKey = toDateKey(now);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const totalDays = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let day = 1; day <= totalDays; day++) {
      cells.push({
        dateKey: toDateKey(new Date(year, month, day)),
        dayNum: day,
      });
    }
    return cells;
  }, [year, month]);

  const champsByDate = useMemo(() => {
    const map = new Map<string, Championship[]>();
    for (const c of championships) {
      const list = map.get(c.race_date) ?? [];
      list.push(c);
      map.set(c.race_date, list);
    }
    map.forEach((list) => list.sort((a, b) => a.start_time.localeCompare(b.start_time)));
    return map;
  }, [championships]);

  const countByChamp = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of registrations) {
      if (!r.is_waitlist) {
        map.set(r.championship_id, (map.get(r.championship_id) ?? 0) + 1);
      }
    }
    return map;
  }, [registrations]);

  const handlePrevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await onGenerateSchedule();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="mk-card rounded-xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono-num text-xs font-bold uppercase tracking-wider text-[#00D2FF]">
              Calendário das Corridas
            </p>
            <h2 className="font-arcade text-2xl text-[#F8FAFC]">{monthInfo.label}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {adminUser && (
              <button
                type="button"
                disabled={generating}
                onClick={handleGenerate}
                className="mk-btn-arcade inline-flex items-center gap-1.5 rounded-lg bg-[#FF3B30] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <CalendarPlus className="h-4 w-4" />
                {generating ? 'Gerando...' : 'Gerar Diárias (20h, 21h & 23h)'}
              </button>
            )}

            <div className="flex items-center gap-1 rounded-lg border border-[#293552] bg-[#090D16] p-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="rounded p-1.5 text-[#94A3B8] hover:bg-[#151E32] hover:text-[#F8FAFC]"
                aria-label="Mês anterior"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setYear(now.getFullYear());
                  setMonth(now.getMonth());
                }}
                className="rounded px-2.5 py-1 text-xs font-semibold text-[#F8FAFC] hover:bg-[#151E32]"
              >
                Mês Atual
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="rounded p-1.5 text-[#94A3B8] hover:bg-[#151E32] hover:text-[#F8FAFC]"
                aria-label="Próximo mês"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Cabeçalho dias da semana */}
        <div className="mt-4 hidden grid-cols-7 gap-2 md:grid">
          {WEEKDAYS.map((wd, idx) => (
            <div
              key={wd}
              className={`rounded-md py-1.5 text-center font-mono-num text-xs font-bold uppercase tracking-wider ${
                idx < 5
                  ? 'bg-[#00D2FF]/15 text-[#00D2FF]'
                  : 'bg-[#151E32]/60 text-[#94A3B8]'
              }`}
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Grade Desktop */}
        <div className="mt-2 hidden grid-cols-7 gap-2 md:grid">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateKey || !cell.dayNum) {
              return <div key={`empty-${idx}`} className="min-h-[110px] rounded-lg bg-[#090D16]/25" />;
            }

            const dayChamps = champsByDate.get(cell.dateKey) ?? [];
            const isToday = cell.dateKey === todayKey;

            return (
              <div
                key={cell.dateKey}
                className={`min-h-[110px] rounded-lg border p-2 transition ${
                  isToday
                    ? 'border-[#00D2FF] bg-[#151E32] ring-1 ring-[#00D2FF]/50'
                    : dayChamps.length > 0
                      ? 'border-[#293552] bg-[#151E32]/80'
                      : 'border-[#293552]/50 bg-[#090D16]/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono-num text-sm font-bold ${
                      isToday ? 'text-[#00D2FF]' : 'text-[#F8FAFC]'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {isToday && (
                    <span className="rounded bg-[#00D2FF] px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#090D16]">
                      Hoje
                    </span>
                  )}
                </div>

                <div className="mt-1.5 space-y-1">
                  {dayChamps.map((c) => {
                    const count = countByChamp.get(c.id) ?? 0;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectSession(c.race_date, c.id)}
                        className={`flex w-full items-center justify-between rounded px-2 py-1 text-left font-mono-num text-[11px] font-bold transition ${
                          c.status === 'finished'
                            ? 'bg-[#090D16]/80 text-[#FACC15] hover:bg-[#090D16]'
                            : c.status === 'locked'
                              ? 'bg-[#FF3B30]/15 text-[#FF3B30] hover:bg-[#FF3B30]/25'
                              : 'bg-[#00D2FF]/15 text-[#00D2FF] hover:bg-[#00D2FF]/25'
                        }`}
                      >
                        <span className="flex items-center gap-1">
                          {c.status === 'finished' ? (
                            <Trophy className="h-3 w-3 text-[#FACC15]" />
                          ) : c.status === 'locked' ? (
                            <Lock className="h-3 w-3 text-[#FF3B30]" />
                          ) : (
                            <Clock className="h-3 w-3 text-[#00D2FF]" />
                          )}
                          {formatTimeShort(c.start_time)}
                        </span>
                        <span>
                          {count}/{c.max_players}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Lista Compacta Mobile */}
        <div className="mt-4 space-y-2 md:hidden">
          {calendarCells
            .filter((c) => c.dateKey && (champsByDate.get(c.dateKey)?.length ?? 0) > 0)
            .map((cell) => {
              const dayChamps = champsByDate.get(cell.dateKey!) ?? [];
              const isToday = cell.dateKey === todayKey;
              return (
                <div
                  key={cell.dateKey}
                  className={`rounded-lg border p-3 ${
                    isToday ? 'border-[#00D2FF] bg-[#151E32]' : 'border-[#293552] bg-[#151E32]/80'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-arcade text-sm capitalize text-[#F8FAFC]">
                      {formatDateBR(cell.dateKey!)}
                    </span>
                    {isToday && (
                      <span className="rounded bg-[#00D2FF] px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#090D16]">
                        Hoje
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {dayChamps.map((c) => {
                      const count = countByChamp.get(c.id) ?? 0;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onSelectSession(c.race_date, c.id)}
                          className="flex items-center justify-between rounded-md border border-[#293552] bg-[#090D16] px-3 py-2 font-mono-num text-xs font-bold text-[#F8FAFC]"
                        >
                          <span>{formatTimeShort(c.start_time)}</span>
                          <span className="text-[#00D2FF]">
                            {count}/{c.max_players}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
}
