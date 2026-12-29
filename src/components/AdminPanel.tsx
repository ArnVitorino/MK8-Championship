import { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Edit3,
  GitMerge,
  KeyRound,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type { AdminUser, Championship, ChampionshipStatus, Player, Registration } from '../types';
import { formatDateBR, formatTimeShort, toDateKey } from '../lib/dateUtils';
import { isSupabaseConfigured } from '../lib/supabase';
import { StatusBadge } from './DailyListView';

interface AdminPanelProps {
  adminUser: AdminUser | null;
  championships: Championship[];
  registrations: Registration[];
  players: Player[];
  focusedChampionshipId: string | null;
  onLogin: (password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onCreateChampionship: (input: {
    title: string;
    race_date: string;
    start_time: string;
    end_time: string;
    max_players: number;
    status: ChampionshipStatus;
    notes: string;
  }) => Promise<void>;
  onGenerateSchedule: () => Promise<void>;
  onUpdateChampionship: (
    id: string,
    patch: Partial<
      Pick<
        Championship,
        'title' | 'race_date' | 'start_time' | 'end_time' | 'max_players' | 'status' | 'notes'
      >
    >
  ) => Promise<void>;
  onDeleteChampionship: (id: string) => Promise<void>;
  onDeleteChampionships: (ids: string[]) => Promise<void>;
  onSaveScores: (
    championshipId: string,
    scores: Record<string, number | null>,
    markFinished: boolean
  ) => Promise<void>;
  onAdminAddPlayer: (championshipId: string, name: string) => Promise<void>;
  onAdminReplaceRegistration: (regId: string, newName: string) => Promise<void>;
  onAdminRemoveRegistration: (regId: string) => Promise<void>;
  onRenamePlayer: (playerId: string, newName: string) => Promise<void>;
  onMergePlayers: (sourceId: string, targetId: string) => Promise<void>;
  onResetDemo: () => void;
}

type AdminSubTab = 'scores' | 'schedule' | 'players';

export function AdminPanel({
  adminUser,
  championships,
  registrations,
  players,
  focusedChampionshipId,
  onLogin,
  onLogout,
  onCreateChampionship,
  onGenerateSchedule,
  onUpdateChampionship,
  onDeleteChampionship,
  onDeleteChampionships,
  onSaveScores,
  onAdminAddPlayer,
  onAdminReplaceRegistration,
  onAdminRemoveRegistration,
  onRenamePlayer,
  onMergePlayers,
  onResetDemo,
}: AdminPanelProps) {
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [subTab, setSubTab] = useState<AdminSubTab>('scores');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [selectedChampId, setSelectedChampId] = useState<string>('');
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({});
  const [markFinished, setMarkFinished] = useState(true);
  const [addPlayerName, setAddPlayerName] = useState('');
  const [editingRegId, setEditingRegId] = useState<string | null>(null);
  const [editingRegName, setEditingRegName] = useState('');
  const [savingScores, setSavingScores] = useState(false);

  const [newTitle, setNewTitle] = useState('Grand Prix Especial');
  const [newDate, setNewDate] = useState(toDateKey(new Date()));
  const [newStart, setNewStart] = useState('20:00');
  const [newEnd, setNewEnd] = useState('21:00');
  const [newMax, setNewMax] = useState(12);
  const [newNotes, setNewNotes] = useState('150cc • Sala oficial');
  const [editingChampId, setEditingChampId] = useState<string | null>(null);
  const [champDraft, setChampDraft] = useState<Partial<Championship>>({});
  const [selectedChampIds, setSelectedChampIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [deletingBulk, setDeletingBulk] = useState(false);

  const [renamingPlayerId, setRenamingPlayerId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [mergeSourceId, setMergeSourceId] = useState('');
  const [mergeTargetId, setMergeTargetId] = useState('');

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const sortedChamps = useMemo(
    () =>
      [...championships].sort(
        (a, b) => b.race_date.localeCompare(a.race_date) || b.start_time.localeCompare(a.start_time)
      ),
    [championships]
  );

  useEffect(() => {
    if (focusedChampionshipId && championships.some((c) => c.id === focusedChampionshipId)) {
      setSelectedChampId(focusedChampionshipId);
      setSubTab('scores');
      return;
    }
    if (!selectedChampId && championships.length > 0) {
      const todayKey = toDateKey(new Date());
      const todayOrNext =
        championships.find((c) => c.race_date >= todayKey) ?? championships[championships.length - 1];
      setSelectedChampId(todayOrNext.id);
    }
  }, [focusedChampionshipId, championships, selectedChampId]);

  const activeChamp = useMemo(
    () => championships.find((c) => c.id === selectedChampId) ?? null,
    [championships, selectedChampId]
  );

  const activeRegs = useMemo(
    () =>
      registrations
        .filter((r) => r.championship_id === selectedChampId)
        .sort((a, b) => a.slot_position - b.slot_position),
    [registrations, selectedChampId]
  );

  useEffect(() => {
    const nextDrafts: Record<string, string> = {};
    for (const r of activeRegs) {
      nextDrafts[r.id] = r.score !== null && r.score !== undefined ? String(r.score) : '';
    }
    setScoreDrafts(nextDrafts);
  }, [activeRegs, selectedChampId]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      await onLogin(password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao entrar como ADM.');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!adminUser) {
    return (
      <div className="mx-auto max-w-md py-6">
        <section className="mk-card rounded-xl p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#FF3B30]/15 text-[#FF3B30]">
              <KeyRound className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-arcade text-xl text-[#F8FAFC]">Acesso Restrito ADM</h2>
              <p className="text-xs text-[#94A3B8]">
                Apenas o administrador pode alterar horários, nomes e pontuações.
              </p>
            </div>
          </div>

          {!isSupabaseConfigured && (
            <div className="mt-4 rounded-lg border border-[#00D2FF]/35 bg-[#00D2FF]/10 p-3 text-xs text-[#F8FAFC]">
              <p className="font-bold text-[#00D2FF]">Modo Demo Local ativo:</p>
              <p className="mt-0.5 text-[#94A3B8]">
                Senha padrão do ADM: <code className="font-bold text-[#F8FAFC]">ADMK8</code>
              </p>
              <button
                type="button"
                onClick={() => setPassword('ADMK8')}
                className="mt-2 rounded-md bg-[#00D2FF] px-2.5 py-1 text-[11px] font-bold text-[#090D16]"
              >
                Preencher senha padrão
              </button>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-3">
            <div>
              <label className="mb-1 block font-mono-num text-xs font-bold uppercase text-[#94A3B8]">
                Senha do ADM
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite a senha do ADM"
                className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3.5 py-2.5 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
              />
            </div>

            {authError && (
              <div className="rounded-lg border border-[#FF3B30]/40 bg-[#FF3B30]/15 px-3 py-2 text-xs font-semibold text-[#F8FAFC]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="mk-btn-arcade w-full rounded-lg bg-[#FF3B30] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {authLoading ? 'Entrando...' : 'Entrar no Painel ADM'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const handleSaveScoresSubmit = async () => {
    if (!activeChamp) return;
    setSavingScores(true);
    try {
      const parsed: Record<string, number | null> = {};
      for (const reg of activeRegs) {
        const raw = (scoreDrafts[reg.id] ?? '').trim();
        if (raw === '') {
          parsed[reg.id] = null;
        } else {
          const n = Number(raw);
          if (Number.isNaN(n) || n < 0 || !Number.isSafeInteger(n)) {
            throw new Error(`Pontuação inválida para ${reg.player_name_snapshot}. Use números inteiros >= 0.`);
          }
          parsed[reg.id] = n;
        }
      }
      await onSaveScores(activeChamp.id, parsed, markFinished);
      showToast('success', 'Pontuações salvas! Rankings Semanal e Mensal atualizados.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Erro ao salvar pontuações.');
    } finally {
      setSavingScores(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Barra ADM */}
      <section className="mk-card rounded-xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#FF3B30] text-white">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-arcade text-xl text-[#F8FAFC]">Painel do Administrador</h2>
              <p className="text-xs text-[#94A3B8]">Sessão ADM autenticada ({adminUser.email})</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isSupabaseConfigured && (
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  showToast('success', 'Dados de demonstração restaurados.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#293552] bg-[#151E32] px-3 py-2 text-xs font-semibold text-[#F8FAFC] hover:border-[#00D2FF]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resetar Demo
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF3B30]/40 bg-[#FF3B30]/15 px-3 py-2 text-xs font-semibold text-[#FF3B30] hover:bg-[#FF3B30]/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>

        {/* Sub-abas do ADM */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#293552] pt-3">
          <button
            type="button"
            onClick={() => setSubTab('scores')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              subTab === 'scores'
                ? 'bg-[#00D2FF] text-[#090D16]'
                : 'border border-[#293552] bg-[#151E32] text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Trophy className="h-4 w-4" />
            Pontuação &amp; Participantes
          </button>
          <button
            type="button"
            onClick={() => setSubTab('schedule')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              subTab === 'schedule'
                ? 'bg-[#00D2FF] text-[#090D16]'
                : 'border border-[#293552] bg-[#151E32] text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <CalendarPlus className="h-4 w-4" />
            Agenda, Datas &amp; Horários
          </button>
          <button
            type="button"
            onClick={() => setSubTab('players')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              subTab === 'players'
                ? 'bg-[#00D2FF] text-[#090D16]'
                : 'border border-[#293552] bg-[#151E32] text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Users className="h-4 w-4" />
            Pilotos &amp; Unificação
          </button>
        </div>
      </section>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold ${
            notice.type === 'success'
              ? 'border-[#00D2FF]/50 bg-[#00D2FF]/15 text-[#00D2FF]'
              : 'border-[#FF3B30]/50 bg-[#FF3B30]/15 text-[#F8FAFC]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice.text}
        </div>
      )}

      {/* SUB-ABA 1: PONTUAÇÃO & PARTICIPANTES */}
      {subTab === 'scores' && (
        <section className="mk-card space-y-5 rounded-xl p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label className="mb-1 block font-mono-num text-xs font-bold uppercase text-[#94A3B8]">
                Selecione o Campeonato do Dia
              </label>
              <select
                value={selectedChampId}
                onChange={(e) => setSelectedChampId(e.target.value)}
                className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3.5 py-2.5 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
              >
                {sortedChamps.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatDateBR(c.race_date)} • {formatTimeShort(c.start_time)}–
                    {formatTimeShort(c.end_time)} • {c.title} ({c.status})
                  </option>
                ))}
              </select>
            </div>

            {activeChamp && (
              <div className="flex items-center gap-2">
                <StatusBadge status={activeChamp.status} />
                <select
                  value={activeChamp.status}
                  onChange={async (e) => {
                    try {
                      await onUpdateChampionship(activeChamp.id, {
                        status: e.target.value as ChampionshipStatus,
                      });
                      showToast('success', 'Status do campeonato atualizado.');
                    } catch (err) {
                      showToast('error', err instanceof Error ? err.message : 'Erro ao atualizar status.');
                    }
                  }}
                  className="rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-xs font-semibold text-[#F8FAFC] outline-none"
                >
                  <option value="open">Aberto</option>
                  <option value="locked">Travado</option>
                  <option value="finished">Finalizado</option>
                </select>
              </div>
            )}
          </div>

          {activeChamp && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!addPlayerName.trim()) return;
                try {
                  await onAdminAddPlayer(activeChamp.id, addPlayerName);
                  setAddPlayerName('');
                  showToast('success', 'Participante adicionado pelo ADM.');
                } catch (err) {
                  showToast('error', err instanceof Error ? err.message : 'Erro ao adicionar.');
                }
              }}
              className="flex flex-col gap-2 rounded-lg border border-[#293552] bg-[#151E32]/80 p-3 sm:flex-row"
            >
              <input
                type="text"
                value={addPlayerName}
                onChange={(e) => setAddPlayerName(e.target.value)}
                placeholder="ADM: Adicionar piloto manualmente na lista..."
                className="flex-1 rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-medium text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00D2FF] px-4 py-2 text-xs font-bold text-[#090D16]"
              >
                <Plus className="h-4 w-4" />
                Adicionar Piloto
              </button>
            </form>
          )}

          {activeRegs.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#94A3B8]">
              Nenhum participante inscrito nesta sessão ainda.
            </p>
          ) : (
            <div className="space-y-2">
              {activeRegs.map((reg) => {
                const pname = playerMap.get(reg.player_id)?.name ?? reg.player_name_snapshot;
                const isEditing = editingRegId === reg.id;

                return (
                  <div
                    key={reg.id}
                    className={`flex flex-col gap-2.5 rounded-lg border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${
                      reg.is_waitlist
                        ? 'border-[#FACC15]/30 bg-[#151E32]'
                        : 'border-[#293552] bg-[#151E32]/85'
                    }`}
                  >
                    <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:flex-1">
                      <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#090D16] text-xs font-bold text-[#00D2FF]">
                        {reg.slot_position}
                      </span>

                      {isEditing ? (
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editingRegName}
                            onChange={(e) => setEditingRegName(e.target.value)}
                            className="w-full min-w-[140px] flex-1 rounded-md border border-[#00D2FF] bg-[#090D16] px-2.5 py-1 text-sm font-semibold text-[#F8FAFC] outline-none sm:max-w-xs"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onAdminReplaceRegistration(reg.id, editingRegName);
                                setEditingRegId(null);
                                showToast('success', 'Participante alterado.');
                              } catch (err) {
                                showToast('error', err instanceof Error ? err.message : 'Erro ao alterar.');
                              }
                            }}
                            className="rounded-md bg-[#00D2FF] px-2.5 py-1 text-xs font-bold text-[#090D16]"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRegId(null)}
                            className="rounded-md border border-[#293552] bg-[#090D16] px-2.5 py-1 text-xs font-semibold text-[#94A3B8]"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold leading-snug text-[#F8FAFC] sm:truncate sm:text-base">
                            {pname}
                            {reg.is_waitlist && (
                              <span className="ml-2 rounded bg-[#FACC15]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FACC15]">
                                Espera
                              </span>
                            )}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                      <label className="text-xs font-semibold text-[#94A3B8]">Pts:</label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={scoreDrafts[reg.id] ?? ''}
                        onChange={(e) =>
                          setScoreDrafts((prev) => ({ ...prev, [reg.id]: e.target.value }))
                        }
                        placeholder="0"
                        className="font-mono-num min-w-0 flex-1 rounded-lg border border-[#293552] bg-[#090D16] px-2.5 py-1.5 text-center text-base font-bold text-[#00D2FF] outline-none focus:border-[#00D2FF] sm:w-40 sm:flex-initial sm:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRegId(reg.id);
                          setEditingRegName(pname);
                        }}
                        title="Alterar nome nesta vaga"
                        className="rounded-md border border-[#293552] bg-[#090D16] p-2 text-[#F8FAFC] hover:border-[#00D2FF]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await onAdminRemoveRegistration(reg.id);
                            showToast('success', 'Participante removido da lista.');
                          } catch (err) {
                            showToast('error', err instanceof Error ? err.message : 'Erro ao remover.');
                          }
                        }}
                        title="Remover participante"
                        className="rounded-md border border-[#293552] p-2 text-[#FF3B30] hover:bg-[#FF3B30]/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="flex flex-col items-start justify-between gap-3 border-t border-[#293552] pt-4 sm:flex-row sm:items-center">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#94A3B8]">
                  <input
                    type="checkbox"
                    checked={markFinished}
                    onChange={(e) => setMarkFinished(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#FF3B30]"
                  />
                  Marcar campeonato como Finalizado ao salvar pontuação
                </label>

                <button
                  type="button"
                  disabled={savingScores}
                  onClick={handleSaveScoresSubmit}
                  className="mk-btn-arcade inline-flex items-center gap-2 rounded-lg bg-[#FF3B30] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingScores ? 'Salvando...' : 'Salvar Pontuação Diária (ADM)'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* SUB-ABA 2: AGENDA, DATAS & HORÁRIOS */}
      {subTab === 'schedule' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="mk-card rounded-xl p-5 lg:col-span-5">
            <h3 className="font-arcade text-lg text-[#F8FAFC]">Criar Novo Campeonato</h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Gere automaticamente a grade padrão ou crie uma corrida extra com data e hora livres.
            </p>

            <button
              type="button"
              onClick={async () => {
                try {
                  await onGenerateSchedule();
                  showToast('success', 'Agenda diária (20h, 21h e 23h) gerada para as próximas 4 semanas!');
                } catch (err) {
                  showToast('error', err instanceof Error ? err.message : 'Erro ao gerar agenda.');
                }
              }}
              className="mk-btn-arcade mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#00D2FF] px-4 py-2.5 text-xs font-bold text-[#090D16]"
            >
              <CalendarPlus className="h-4 w-4" />
              Gerar Diárias (20h, 21h &amp; 23h) • 4 Semanas
            </button>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await onCreateChampionship({
                    title: newTitle.trim() || 'Grand Prix Diário',
                    race_date: newDate,
                    start_time: newStart,
                    end_time: newEnd,
                    max_players: newMax,
                    status: 'open',
                    notes: newNotes.trim(),
                  });
                  showToast('success', 'Novo campeonato criado com sucesso!');
                } catch (err) {
                  showToast('error', err instanceof Error ? err.message : 'Erro ao criar campeonato.');
                }
              }}
              className="mt-5 space-y-3 border-t border-[#293552] pt-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">Título</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">Data</label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">Máx. Vagas</label>
                  <input
                    type="number"
                    min={2}
                    max={24}
                    value={newMax}
                    onChange={(e) => setNewMax(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Atalho de Horário
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: '20h–21h', start: '20:00', end: '21:00', title: 'Nintendo Switch Online 20h às 21h' },
                    { label: '21h–22h', start: '21:00', end: '22:00', title: 'Nintendo Switch Online 21h às 22h' },
                    { label: '23h–00h', start: '23:00', end: '00:00', title: 'Nintendo Switch Online 23h às 00h' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setNewStart(preset.start);
                        setNewEnd(preset.end);
                        setNewTitle(preset.title);
                      }}
                      className={`rounded-lg border px-2 py-1.5 font-mono-num text-xs font-bold transition ${
                        newStart === preset.start
                          ? 'border-[#00D2FF] bg-[#00D2FF]/15 text-[#00D2FF]'
                          : 'border-[#293552] bg-[#090D16] text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">Início</label>
                  <input
                    type="time"
                    required
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">Fim</label>
                  <input
                    type="time"
                    required
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">Observação</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
                />
              </div>

              <button
                type="submit"
                className="mk-btn-arcade w-full rounded-lg bg-[#FF3B30] px-4 py-2.5 text-sm font-bold text-white"
              >
                Criar Campeonato
              </button>
            </form>
          </section>

          <section className="mk-card rounded-xl p-5 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-arcade text-lg text-[#F8FAFC]">
                Editar Data, Hora ou Excluir Sessões ({sortedChamps.length})
              </h3>

              {sortedChamps.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedChampIds.length === sortedChamps.length) {
                        setSelectedChampIds([]);
                        setConfirmBulkDelete(false);
                      } else {
                        setSelectedChampIds(sortedChamps.map((c) => c.id));
                      }
                    }}
                    className="rounded-md border border-[#293552] bg-[#090D16] px-2.5 py-1 text-xs font-semibold text-[#F8FAFC] hover:border-[#00D2FF]"
                  >
                    {selectedChampIds.length === sortedChamps.length
                      ? 'Desmarcar todas'
                      : 'Selecionar todas'}
                  </button>

                  {selectedChampIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(true)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#FF3B30] px-3 py-1 text-xs font-bold text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir ({selectedChampIds.length})
                    </button>
                  )}
                </div>
              )}
            </div>

            {confirmBulkDelete && selectedChampIds.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FF3B30]/50 bg-[#FF3B30]/15 p-3 text-xs">
                <span className="font-semibold text-[#F8FAFC]">
                  Excluir {selectedChampIds.length} corrida(s) selecionada(s) e todas as suas inscrições/pontos?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deletingBulk}
                    onClick={async () => {
                      setDeletingBulk(true);
                      try {
                        const count = selectedChampIds.length;
                        await onDeleteChampionships(selectedChampIds);
                        setSelectedChampIds([]);
                        setConfirmBulkDelete(false);
                        showToast('success', `${count} corrida(s) excluída(s) com sucesso.`);
                      } catch (err) {
                        showToast(
                          'error',
                          err instanceof Error ? err.message : 'Erro ao excluir corridas.'
                        );
                      } finally {
                        setDeletingBulk(false);
                      }
                    }}
                    className="rounded-md bg-[#FF3B30] px-3 py-1.5 font-bold text-white disabled:opacity-50"
                  >
                    {deletingBulk ? 'Excluindo...' : 'Confirmar exclusão'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDelete(false)}
                    className="rounded-md border border-[#293552] bg-[#090D16] px-3 py-1.5 font-semibold text-[#94A3B8]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
              {sortedChamps.map((c) => {
                const isEditing = editingChampId === c.id;
                const isChecked = selectedChampIds.includes(c.id);
                return (
                  <div
                    key={c.id}
                    className={`rounded-lg border p-3 transition ${
                      isChecked
                        ? 'border-[#FF3B30]/60 bg-[#FF3B30]/10'
                        : 'border-[#293552] bg-[#151E32]/85'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={champDraft.title ?? c.title}
                          onChange={(e) => setChampDraft((d) => ({ ...d, title: e.target.value }))}
                          className="w-full rounded-md border border-[#00D2FF] bg-[#090D16] px-2.5 py-1.5 text-sm font-semibold text-[#F8FAFC]"
                        />
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="date"
                            value={champDraft.race_date ?? c.race_date}
                            onChange={(e) =>
                              setChampDraft((d) => ({ ...d, race_date: e.target.value }))
                            }
                            className="rounded-md border border-[#293552] bg-[#090D16] px-2 py-1 text-xs font-semibold text-[#F8FAFC]"
                          />
                          <input
                            type="time"
                            value={formatTimeShort(champDraft.start_time ?? c.start_time)}
                            onChange={(e) =>
                              setChampDraft((d) => ({ ...d, start_time: e.target.value }))
                            }
                            className="rounded-md border border-[#293552] bg-[#090D16] px-2 py-1 text-xs font-semibold text-[#F8FAFC]"
                          />
                          <input
                            type="time"
                            value={formatTimeShort(champDraft.end_time ?? c.end_time)}
                            onChange={(e) =>
                              setChampDraft((d) => ({ ...d, end_time: e.target.value }))
                            }
                            className="rounded-md border border-[#293552] bg-[#090D16] px-2 py-1 text-xs font-semibold text-[#F8FAFC]"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onUpdateChampionship(c.id, champDraft);
                                setEditingChampId(null);
                                showToast('success', 'Data/hora do campeonato atualizada.');
                              } catch (err) {
                                showToast('error', err instanceof Error ? err.message : 'Erro ao editar.');
                              }
                            }}
                            className="rounded-md bg-[#00D2FF] px-3 py-1.5 text-xs font-bold text-[#090D16]"
                          >
                            Salvar Alterações
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingChampId(null)}
                            className="rounded-md border border-[#293552] bg-[#090D16] px-3 py-1.5 text-xs font-semibold text-[#94A3B8]"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              setConfirmBulkDelete(false);
                              if (e.target.checked) {
                                setSelectedChampIds((prev) => [...prev, c.id]);
                              } else {
                                setSelectedChampIds((prev) => prev.filter((id) => id !== c.id));
                              }
                            }}
                            aria-label={`Selecionar ${c.title}`}
                            className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded accent-[#FF3B30]"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#F8FAFC]">{c.title}</span>
                              <StatusBadge status={c.status} />
                            </div>
                            <p className="text-xs text-[#94A3B8]">
                              {formatDateBR(c.race_date)} • {formatTimeShort(c.start_time)} às{' '}
                              {formatTimeShort(c.end_time)} • {c.max_players} vagas
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingChampId(c.id);
                              setChampDraft({
                                title: c.title,
                                race_date: c.race_date,
                                start_time: c.start_time,
                                end_time: c.end_time,
                              });
                            }}
                            className="rounded-md border border-[#293552] bg-[#090D16] p-2 text-[#F8FAFC] hover:border-[#00D2FF]"
                            title="Editar data, hora e título"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onDeleteChampionship(c.id);
                                showToast('success', 'Campeonato excluído.');
                              } catch (err) {
                                showToast('error', err instanceof Error ? err.message : 'Erro ao excluir.');
                              }
                            }}
                            className="rounded-md border border-[#293552] p-2 text-[#FF3B30] hover:bg-[#FF3B30]/20"
                            title="Excluir campeonato"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SUB-ABA 3: PILOTOS & CONSISTÊNCIA */}
      {subTab === 'players' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="mk-card rounded-xl p-5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <GitMerge className="h-5 w-5 text-[#00D2FF]" />
              <h3 className="font-arcade text-lg text-[#F8FAFC]">Unificar Pilotos Duplicados</h3>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Se alguém digitou o nome diferente em outro dia (ex: &quot;Joao&quot; e &quot;João Silva&quot;), una os dois aqui para juntar toda a pontuação no ranking.
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId) {
                  showToast('error', 'Selecione dois pilotos diferentes.');
                  return;
                }
                try {
                  await onMergePlayers(mergeSourceId, mergeTargetId);
                  setMergeSourceId('');
                  setMergeTargetId('');
                  showToast('success', 'Pilotos unificados! Pontuações somadas no ranking.');
                } catch (err) {
                  showToast('error', err instanceof Error ? err.message : 'Erro ao unificar.');
                }
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Nome errado / duplicado (será removido)
                </label>
                <select
                  value={mergeSourceId}
                  onChange={(e) => setMergeSourceId(e.target.value)}
                  className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-semibold text-[#F8FAFC]"
                >
                  <option value="">Selecione...</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Manter e somar pontos em (piloto oficial)
                </label>
                <select
                  value={mergeTargetId}
                  onChange={(e) => setMergeTargetId(e.target.value)}
                  className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3 py-2 text-sm font-semibold text-[#F8FAFC]"
                >
                  <option value="">Selecione...</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="mk-btn-arcade w-full rounded-lg bg-[#00D2FF] px-4 py-2.5 text-xs font-bold uppercase text-[#090D16]"
              >
                Unificar Pilotos
              </button>
            </form>
          </section>

          <section className="mk-card rounded-xl p-5 lg:col-span-7">
            <h3 className="mb-3 font-arcade text-lg text-[#F8FAFC]">
              Todos os Pilotos ({players.length})
            </h3>
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {players.map((p) => {
                const isRenaming = renamingPlayerId === p.id;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#293552] bg-[#151E32]/85 px-3.5 py-2.5"
                  >
                    {isRenaming ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="flex-1 rounded-md border border-[#00D2FF] bg-[#090D16] px-2.5 py-1 text-sm font-semibold text-[#F8FAFC]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onRenamePlayer(p.id, renameValue);
                              setRenamingPlayerId(null);
                              showToast('success', 'Piloto renomeado em todo o histórico!');
                            } catch (err) {
                              showToast('error', err instanceof Error ? err.message : 'Erro ao renomear.');
                            }
                          }}
                          className="rounded-md bg-[#00D2FF] px-3 py-1 text-xs font-bold text-[#090D16]"
                        >
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingPlayerId(null)}
                          className="rounded-md border border-[#293552] bg-[#090D16] px-3 py-1 text-xs font-semibold text-[#94A3B8]"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="font-semibold text-[#F8FAFC]">{p.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingPlayerId(p.id);
                            setRenameValue(p.name);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#293552] bg-[#090D16] px-2.5 py-1 text-xs font-semibold text-[#F8FAFC] hover:border-[#00D2FF]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Renomear
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
