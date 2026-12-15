import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { AdminUser, AppTab, Championship, Player, Registration } from './types';
import { toDateKey } from './lib/dateUtils';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  adminMergePlayers,
  adminRemoveRegistration,
  adminRenamePlayer,
  adminReplaceRegistrationPlayer,
  adminSaveScores,
  createChampionship,
  deleteChampionship,
  deleteChampionships,
  fetchAllData,
  generateWeekdaySchedule,
  getCurrentAdmin,
  registerPlayerInChampionship,
  resetDemoData,
  signInAdmin,
  signOutAdmin,
  updateChampionship,
} from './lib/dataService';
import { Navbar } from './components/Navbar';
import { DailyListView } from './components/DailyListView';
import { CalendarView } from './components/CalendarView';
import { RankingView } from './components/RankingView';
import { AdminPanel } from './components/AdminPanel';

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('daily');
  const [players, setPlayers] = useState<Player[]>([]);
  const [championships, setChampionships] = useState<Championship[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>(toDateKey(new Date()));
  const [selectedChampionshipId, setSelectedChampionshipId] = useState<string | null>(null);
  const [adminFocusedChampId, setAdminFocusedChampId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const didAutoSelectInitialDate = useRef(false);

  const refreshData = useCallback(async () => {
    try {
      setErrorBanner(null);
      const data = await fetchAllData();
      setPlayers(data.players);
      setChampionships(data.championships);
      setRegistrations(data.registrations);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao carregar dados.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
    void getCurrentAdmin().then(setAdminUser);
  }, [refreshData]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel('mk8-live-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'championships' }, () => {
        void refreshData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'registrations' }, () => {
        void refreshData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => {
        void refreshData();
      })
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [refreshData]);

  useEffect(() => {
    if (didAutoSelectInitialDate.current || championships.length === 0) return;
    didAutoSelectInitialDate.current = true;
    const hasSelectedDay = championships.some((c) => c.race_date === selectedDate);
    if (!hasSelectedDay) {
      const todayKey = toDateKey(new Date());
      const next = championships.find((c) => c.race_date >= todayKey);
      if (next) {
        setSelectedDate(next.race_date);
      }
    }
  }, [championships, selectedDate]);

  const nextChampionship = useMemo(() => {
    const todayKey = toDateKey(new Date());
    return (
      championships.find((c) => c.race_date >= todayKey && c.status === 'open') ??
      championships.find((c) => c.race_date >= todayKey) ??
      championships[championships.length - 1] ??
      null
    );
  }, [championships]);

  return (
    <div className="min-h-screen pb-14">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        adminUser={adminUser}
        nextChampionship={nextChampionship}
        registrations={registrations}
        onOpenChampionship={(dateKey, champId) => {
          setSelectedDate(dateKey);
          setSelectedChampionshipId(champId);
          setActiveTab('daily');
        }}
      />

      {!isSupabaseConfigured && (
        <div className="mx-auto mt-3 max-w-[1280px] px-3 sm:px-6">
          <div className="rounded-lg border border-[#293552] bg-[#0E1525]/85 px-4 py-2 text-center text-xs font-medium text-[#94A3B8] backdrop-blur-md">
            Modo Demonstração Local ativo — os dados ficam salvos apenas neste navegador. Configure{' '}
            <code className="rounded bg-[#151E32] px-1.5 py-0.5 font-bold text-[#00D2FF]">.env</code>{' '}
            com seu projeto <strong className="text-[#F8FAFC]">Supabase</strong> para sincronizar online com todo o grupo.
          </div>
        </div>
      )}

      {errorBanner && (
        <div className="mx-auto mt-4 max-w-[1280px] px-3 sm:px-6">
          <div className="flex items-center justify-between rounded-lg border border-[#FF3B30]/40 bg-[#FF3B30]/15 px-4 py-3 text-sm font-semibold text-[#F8FAFC]">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => void refreshData()}
              className="inline-flex items-center gap-1 rounded-md bg-[#FF3B30] px-3 py-1 text-xs text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tentar novamente
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1280px] px-3 pt-5 sm:px-6">
        {loading ? (
          <div className="mk-card flex flex-col items-center justify-center rounded-xl p-14 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#00D2FF] border-t-transparent" />
            <p className="mt-4 font-arcade text-sm uppercase tracking-wider text-[#94A3B8]">
              Aquecendo os motores...
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'daily' && (
              <DailyListView
                championships={championships}
                registrations={registrations}
                players={players}
                selectedDate={selectedDate}
                selectedChampionshipId={selectedChampionshipId}
                onSelectDate={(d) => {
                  setSelectedDate(d);
                  setSelectedChampionshipId(null);
                }}
                onSelectChampionship={(id) => setSelectedChampionshipId(id)}
                onRegisterPlayer={async (champId, name, characterName) => {
                  await registerPlayerInChampionship(champId, name, Boolean(adminUser), characterName);
                  await refreshData();
                }}
                onAdminRemoveRegistration={async (regId) => {
                  await adminRemoveRegistration(regId);
                  await refreshData();
                }}
                onOpenAdminScores={(champId) => {
                  setAdminFocusedChampId(champId);
                  setActiveTab('admin');
                }}
                adminUser={adminUser}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                championships={championships}
                registrations={registrations}
                adminUser={adminUser}
                onSelectSession={(dateKey, champId) => {
                  setSelectedDate(dateKey);
                  setSelectedChampionshipId(champId);
                  setActiveTab('daily');
                }}
                onGenerateSchedule={async () => {
                  await generateWeekdaySchedule(28);
                  await refreshData();
                }}
              />
            )}

            {activeTab === 'weekly' && (
              <RankingView
                mode="weekly"
                championships={championships}
                registrations={registrations}
                players={players}
              />
            )}

            {activeTab === 'monthly' && (
              <RankingView
                mode="monthly"
                championships={championships}
                registrations={registrations}
                players={players}
              />
            )}

            {activeTab === 'admin' && (
              <AdminPanel
                adminUser={adminUser}
                championships={championships}
                registrations={registrations}
                players={players}
                focusedChampionshipId={adminFocusedChampId}
                onLogin={async (pass) => {
                  const logged = await signInAdmin(pass);
                  setAdminUser(logged);
                }}
                onLogout={async () => {
                  await signOutAdmin();
                  setAdminUser(null);
                }}
                onCreateChampionship={async (input) => {
                  await createChampionship(input);
                  await refreshData();
                }}
                onGenerateSchedule={async () => {
                  await generateWeekdaySchedule(28);
                  await refreshData();
                }}
                onUpdateChampionship={async (id, patch) => {
                  await updateChampionship(id, patch);
                  await refreshData();
                }}
                onDeleteChampionship={async (id) => {
                  await deleteChampionship(id);
                  await refreshData();
                }}
                onDeleteChampionships={async (ids) => {
                  await deleteChampionships(ids);
                  await refreshData();
                }}
                onSaveScores={async (champId, scores, markFinished) => {
                  await adminSaveScores(champId, scores, markFinished);
                  await refreshData();
                }}
                onAdminAddPlayer={async (champId, name) => {
                  await registerPlayerInChampionship(champId, name, true);
                  await refreshData();
                }}
                onAdminReplaceRegistration={async (regId, newName) => {
                  await adminReplaceRegistrationPlayer(regId, newName);
                  await refreshData();
                }}
                onAdminRemoveRegistration={async (regId) => {
                  await adminRemoveRegistration(regId);
                  await refreshData();
                }}
                onRenamePlayer={async (playerId, newName) => {
                  await adminRenamePlayer(playerId, newName);
                  await refreshData();
                }}
                onMergePlayers={async (sourceId, targetId) => {
                  await adminMergePlayers(sourceId, targetId);
                  await refreshData();
                }}
                onResetDemo={() => {
                  resetDemoData();
                  void refreshData();
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
