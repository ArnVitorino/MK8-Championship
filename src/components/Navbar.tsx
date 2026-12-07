import {
  CalendarDays,
  Flame,
  Gamepad2,
  ListChecks,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import type { AdminUser, AppTab, Championship, Registration } from '../types';
import { formatDateBR, formatTimeShort } from '../lib/dateUtils';
import { isSupabaseConfigured } from '../lib/supabase';
import { InstallAppButton } from './InstallAppButton';

interface NavbarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  adminUser: AdminUser | null;
  nextChampionship: Championship | null;
  registrations: Registration[];
  onOpenChampionship: (dateKey: string, championshipId: string) => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; shortLabel: string; icon: typeof ListChecks }> = [
  { id: 'daily', label: 'Lista Diária', shortLabel: 'Lista', icon: ListChecks },
  { id: 'calendar', label: 'Calendário', shortLabel: 'Agenda', icon: CalendarDays },
  { id: 'weekly', label: 'Ranking Semanal', shortLabel: 'Semanal', icon: Flame },
  { id: 'monthly', label: 'Ranking do Mês', shortLabel: 'Mensal', icon: Trophy },
];

export function Navbar({
  activeTab,
  onTabChange,
  adminUser,
  nextChampionship,
  registrations,
  onOpenChampionship,
}: NavbarProps) {
  const nextSlotsCount = nextChampionship
    ? registrations.filter((r) => r.championship_id === nextChampionship.id && !r.is_waitlist).length
    : 0;

  return (
    <div className="mx-auto max-w-[1280px] px-3 pt-4 sm:px-6 sm:pt-5">
      <header className="mk-card overflow-hidden rounded-xl">
        {/* Top Broadcast Studio Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <button
            type="button"
            onClick={() => onTabChange('daily')}
            className="flex items-center gap-3.5 text-left"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FF3B30] text-white shadow-lg shadow-[#FF3B30]/25">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-num rounded bg-[#00D2FF]/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#00D2FF]">
                  MK8 Deluxe · Switch
                </span>
                <span className="font-mono-num hidden text-[11px] text-[#94A3B8] sm:inline">
                  20H • 21H • 23H
                </span>
                <span
                  className={`font-mono-num inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                    isSupabaseConfigured
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSupabaseConfigured ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  {isSupabaseConfigured ? 'Online' : 'Demo Local'}
                </span>
              </div>
              <h1 className="font-arcade text-xl leading-tight text-[#F8FAFC] sm:text-[24px]">
                Copa Turbo — Broadcast Arena
              </h1>
            </div>
          </button>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
            <InstallAppButton />
            {nextChampionship && (
              <button
                type="button"
                onClick={() => onOpenChampionship(nextChampionship.race_date, nextChampionship.id)}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#293552] bg-[#151E32]/90 px-3 py-2 text-left transition hover:border-[#00D2FF] sm:flex-initial sm:justify-start sm:px-3.5"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#00D2FF]" />
                <span className="font-mono-num truncate text-[12px] text-[#F8FAFC]">
                  {formatDateBR(nextChampionship.race_date)} ·{' '}
                  {formatTimeShort(nextChampionship.start_time)} ·{' '}
                  <strong className="text-[#00D2FF]">
                    {nextSlotsCount}/{nextChampionship.max_players}
                  </strong>
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onTabChange('admin')}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors sm:px-3.5 ${
                adminUser
                  ? 'border-[#FF3B30] bg-[#FF3B30]/15 text-[#F8FAFC]'
                  : activeTab === 'admin'
                    ? 'border-[#00D2FF] bg-[#151E32] text-[#00D2FF]'
                    : 'border-[#293552] bg-[#151E32] text-[#F8FAFC] hover:border-[#00D2FF]'
              }`}
            >
              <ShieldCheck
                className={`h-4 w-4 ${adminUser ? 'text-[#FF3B30]' : 'text-[#00D2FF]'}`}
              />
              <span className="hidden sm:inline">
                {adminUser ? 'Modo: ADM (Total)' : 'Entrar como ADM'}
              </span>
              <span className="sm:hidden">{adminUser ? 'ADM' : 'ADM'}</span>
            </button>
          </div>
        </div>

        {/* Barra de Abas Separadas */}
        <nav
          aria-label="Seções do campeonato"
          className="grid grid-cols-4 gap-1.5 border-t border-[#293552] bg-[#090D16]/70 px-3 py-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:px-5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors sm:flex-row sm:gap-2 sm:px-3.5 sm:text-[13px] ${
                  isActive
                    ? 'bg-[#FF3B30] text-white shadow-md shadow-[#FF3B30]/20'
                    : 'border border-[#293552] bg-[#151E32]/70 text-[#94A3B8] hover:border-[#00D2FF]/60 hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </header>
    </div>
  );
}
