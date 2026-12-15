import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Flag,
  Lock,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { AdminUser, Championship, Player, Registration } from '../types';
import {
  cleanDisplayName,
  formatDateBR,
  formatDateLongBR,
  formatTimeShort,
  normalizeName,
  toDateKey,
} from '../lib/dateUtils';
import { buildWhatsAppListText } from '../lib/ranking';
import { getCharacterMeta, MK_CHARACTERS } from '../lib/characters';

interface DailyListViewProps {
  championships: Championship[];
  registrations: Registration[];
  players: Player[];
  selectedDate: string;
  selectedChampionshipId: string | null;
  onSelectDate: (dateKey: string) => void;
  onSelectChampionship: (id: string) => void;
  onRegisterPlayer: (
    championshipId: string,
    name: string,
    characterName?: string | null
  ) => Promise<void>;
  onAdminRemoveRegistration: (regId: string) => Promise<void>;
  onOpenAdminScores: (championshipId: string) => void;
  adminUser: AdminUser | null;
}

export function DailyListView({
  championships,
  registrations,
  players,
  selectedDate,
  selectedChampionshipId,
  onSelectDate,
  onSelectChampionship,
  onRegisterPlayer,
  onAdminRemoveRegistration,
  onOpenAdminScores,
  adminUser,
}: DailyListViewProps) {
  const [nameInput, setNameInput] = useState('');
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const todayKey = toDateKey(new Date());
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = toDateKey(tomorrow);

  const dayChampionships = useMemo(
    () =>
      championships
        .filter((c) => c.race_date === selectedDate)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [championships, selectedDate]
  );

  const activeChampionship = useMemo(() => {
    if (selectedChampionshipId) {
      const found = dayChampionships.find((c) => c.id === selectedChampionshipId);
      if (found) return found;
    }
    return dayChampionships[0] ?? null;
  }, [dayChampionships, selectedChampionshipId]);

  const activeRegistrations = useMemo(() => {
    if (!activeChampionship) return [];
    return registrations
      .filter((r) => r.championship_id === activeChampionship.id)
      .sort((a, b) => a.slot_position - b.slot_position);
  }, [registrations, activeChampionship]);

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const mainGrid = useMemo(
    () => activeRegistrations.filter((r) => !r.is_waitlist),
    [activeRegistrations]
  );
  const waitlist = useMemo(
    () => activeRegistrations.filter((r) => r.is_waitlist),
    [activeRegistrations]
  );

  const normalizedInput = normalizeName(nameInput);
  const duplicateInSession = useMemo(() => {
    if (!normalizedInput) return false;
    return activeRegistrations.some((r) => {
      const pname = playerMap.get(r.player_id)?.name ?? r.player_name_snapshot;
      return normalizeName(pname) === normalizedInput;
    });
  }, [activeRegistrations, normalizedInput, playerMap]);

  const suggestions = useMemo(() => {
    if (!normalizedInput) return players.slice(0, 6);
    return players
      .filter((p) => p.normalized_name.includes(normalizedInput))
      .slice(0, 6);
  }, [players, normalizedInput]);

  const nextAvailableSlot = activeRegistrations.length + 1;
  const willBeWaitlist = activeChampionship ? nextAvailableSlot > activeChampionship.max_players : false;

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const countdownInfo = useMemo(() => {
    if (!activeChampionship) return null;
    const startStr = `${activeChampionship.race_date}T${formatTimeShort(activeChampionship.start_time)}:00`;
    const startMs = new Date(startStr).getTime();
    if (Number.isNaN(startMs)) return null;

    const diffSec = Math.floor((startMs - nowMs) / 1000);
    if (diffSec <= 0) {
      return { lockedByTime: true, label: 'Horário atingido • Inscrições travadas' };
    }

    const days = Math.floor(diffSec / 86400);
    const hours = Math.floor((diffSec % 86400) / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;

    if (days > 0) {
      return { lockedByTime: false, label: `Começa em ${days}d ${hours}h ${mins}m` };
    }
    if (hours > 0) {
      return {
        lockedByTime: false,
        label: `Começa em ${hours}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`,
      };
    }
    return {
      lockedByTime: false,
      label: `Começa em ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`,
    };
  }, [activeChampionship, nowMs]);

  const isRegistrationClosed =
    !activeChampionship ||
    (!adminUser &&
      (activeChampionship.status !== 'open' || Boolean(countdownInfo?.lockedByTime)));

  const canRegister =
    Boolean(activeChampionship) &&
    !isRegistrationClosed &&
    cleanDisplayName(nameInput).length >= 2 &&
    !duplicateInSession;

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!canRegister) return;
    setConfirmModalOpen(true);
  };

  const handleConfirmRegister = async () => {
    if (!activeChampionship) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await onRegisterPlayer(activeChampionship.id, nameInput, selectedCharacter);
      setFeedback({
        type: 'success',
        text: willBeWaitlist
          ? `${cleanDisplayName(nameInput)} entrou na Lista de Espera (#${nextAvailableSlot - activeChampionship.max_players})!`
          : `${cleanDisplayName(nameInput)} confirmado na vaga #${nextAvailableSlot} e travado!`,
      });
      setNameInput('');
      setSelectedCharacter(null);
      setConfirmModalOpen(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível concluir a inscrição.',
      });
      setConfirmModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    if (!activeChampionship) return;
    const text = buildWhatsAppListText(activeChampionship, activeRegistrations, players);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedback({ type: 'error', text: 'Não foi possível copiar automaticamente.' });
    }
  };

  const upcomingDates = useMemo(() => {
    const dates = Array.from(new Set(championships.map((c) => c.race_date))).sort();
    return dates.filter((d) => d >= todayKey).slice(0, 5);
  }, [championships, todayKey]);

  return (
    <div className="space-y-5">
      {/* Seletor de Data do Dia */}
      <section className="mk-card rounded-xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono-num text-xs font-bold uppercase tracking-wider text-[#00D2FF]">
              Lista Diária · 12 Vagas
            </p>
            <h2 className="font-arcade text-xl capitalize text-[#F8FAFC] sm:text-2xl">
              {formatDateLongBR(selectedDate)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold uppercase transition ${
                selectedDate === todayKey
                  ? 'bg-[#00D2FF] text-[#090D16]'
                  : 'border border-[#293552] bg-[#151E32] text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(tomorrowKey)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold uppercase transition ${
                selectedDate === tomorrowKey
                  ? 'bg-[#00D2FF] text-[#090D16]'
                  : 'border border-[#293552] bg-[#151E32] text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Amanhã
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="rounded-lg border border-[#293552] bg-[#090D16] px-3 py-1.5 text-sm font-semibold text-[#F8FAFC] outline-none focus:border-[#00D2FF]"
            />
          </div>
        </div>

        {upcomingDates.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#293552] pt-3">
            <span className="mr-1 text-xs font-medium text-[#94A3B8]">Próximos dias:</span>
            {upcomingDates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onSelectDate(d)}
                className={`font-mono-num rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  d === selectedDate
                    ? 'bg-[#FF3B30] text-white'
                    : 'border border-[#293552] bg-[#151E32]/70 text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {formatDateBR(d)}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Sessões do dia (20h e 23h) */}
      {dayChampionships.length === 0 ? (
        <div className="mk-card rounded-xl p-10 text-center">
          <Flag className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h3 className="mt-3 font-arcade text-xl text-[#F8FAFC]">
            Nenhum campeonato programado para este dia
          </h3>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Os campeonatos acontecem de Segunda a Sexta (20h–21h e 23h–00h), ou conforme agenda do ADM.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {dayChampionships.map((champ) => {
              const regs = registrations.filter((r) => r.championship_id === champ.id && !r.is_waitlist);
              const isSelected = activeChampionship?.id === champ.id;
              return (
                <button
                  key={champ.id}
                  type="button"
                  onClick={() => onSelectChampionship(champ.id)}
                  className={`mk-card flex items-center justify-between rounded-xl p-4 text-left transition ${
                    isSelected
                      ? 'border-[#00D2FF] ring-1 ring-[#00D2FF]'
                      : 'opacity-85 hover:border-[#00D2FF]/50 hover:opacity-100'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num inline-flex items-center gap-1 rounded bg-[#FF3B30] px-2.5 py-0.5 text-xs font-bold text-white">
                        <Clock className="h-3.5 w-3.5" />
                        {formatTimeShort(champ.start_time)} – {formatTimeShort(champ.end_time)}
                      </span>
                      <StatusBadge status={champ.status} />
                    </div>
                    <h3 className="mt-2 font-arcade text-lg text-[#F8FAFC]">{champ.title}</h3>
                    {champ.notes && <p className="text-xs text-[#94A3B8]">{champ.notes}</p>}
                  </div>

                  <div className="text-right">
                    <div className="font-mono-num text-2xl font-bold text-[#00D2FF]">
                      {regs.length}
                      <span className="text-sm text-[#94A3B8]">/{champ.max_players}</span>
                    </div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Vagas
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {activeChampionship && (
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Coluna Esquerda: Inscrição + Regras + WhatsApp */}
              <div className="space-y-4 lg:col-span-5">
                <section className="mk-card rounded-xl p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-arcade text-lg text-[#F8FAFC]">Garantir Vaga</h3>
                    <button
                      type="button"
                      onClick={handleCopyWhatsApp}
                      className="mk-btn-arcade inline-flex items-center gap-1.5 rounded-lg bg-[#00D2FF] px-3 py-1.5 text-xs font-bold text-[#090D16]"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copiado!' : 'Copiar WhatsApp'}
                    </button>
                  </div>

                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Digite seu nome ou escolha um piloto já cadastrado para manter sua pontuação unificada no ranking.
                  </p>

                  {countdownInfo && (
                    <div
                      className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 font-mono-num text-xs font-bold ${
                        countdownInfo.lockedByTime
                          ? 'border-[#FF3B30]/40 bg-[#FF3B30]/10 text-[#FF3B30]'
                          : 'border-[#00D2FF]/35 bg-[#00D2FF]/10 text-[#00D2FF]'
                      }`}
                    >
                      <Timer className="h-4 w-4 shrink-0" />
                      <span>{countdownInfo.label}</span>
                    </div>
                  )}

                  {isRegistrationClosed ? (
                    <div className="mt-4 rounded-lg border border-[#FACC15]/30 bg-[#151E32] p-4 text-sm text-[#F8FAFC]">
                      <div className="flex items-center gap-2 font-bold text-[#FACC15]">
                        <Lock className="h-4 w-4" />
                        Inscrições{' '}
                        {activeChampionship.status === 'finished'
                          ? 'Finalizadas'
                          : countdownInfo?.lockedByTime
                            ? 'Travadas pelo Horário'
                            : 'Travadas'}
                      </div>
                      <p className="mt-1 text-xs text-[#94A3B8]">
                        Apenas o ADM pode adicionar, remover ou editar participantes desta lista agora.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleOpenConfirm} className="mt-4 space-y-3">
                      <div className="relative">
                        <label className="mb-1 block font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                          Nome do Piloto
                        </label>
                        <input
                          type="text"
                          value={nameInput}
                          maxLength={32}
                          onFocus={() => setShowSuggestions(true)}
                          onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
                          onChange={(e) => {
                            setNameInput(e.target.value);
                            setShowSuggestions(true);
                            setFeedback(null);
                          }}
                          placeholder="Ex: Arnaldo, Lucas Turbo..."
                          className="w-full rounded-lg border border-[#293552] bg-[#090D16] px-3.5 py-2.5 text-base font-semibold text-[#F8FAFC] placeholder:text-[#94A3B8]/60 outline-none focus:border-[#00D2FF] sm:text-sm"
                        />

                        {showSuggestions && suggestions.length > 0 && (
                          <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-[#293552] bg-[#0E1525] shadow-2xl">
                            <div className="border-b border-[#293552] bg-[#151E32] px-3 py-1.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                              Pilotos Cadastrados (clique para usar)
                            </div>
                            {suggestions.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setNameInput(p.name);
                                  if (p.favorite_character) {
                                    setSelectedCharacter(p.favorite_character);
                                  }
                                  setShowSuggestions(false);
                                }}
                                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-semibold text-[#F8FAFC] hover:bg-[#00D2FF]/15"
                              >
                                <span className="flex items-center gap-2">
                                  <UserCheck className="h-3.5 w-3.5 text-[#00D2FF]" />
                                  {p.name}
                                </span>
                                <span className="text-[11px] text-[#94A3B8]">Usar nome</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Seletor de Personagem MK8 */}
                      <div>
                        <label className="mb-1.5 block font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                          Personagem (opcional)
                        </label>
                        <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#293552] bg-[#090D16]/80 p-2">
                          {MK_CHARACTERS.map((char) => {
                            const active = selectedCharacter === char.name;
                            return (
                              <button
                                key={char.id}
                                type="button"
                                onClick={() =>
                                  setSelectedCharacter(active ? null : char.name)
                                }
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                                  active
                                    ? 'bg-[#00D2FF] text-[#090D16]'
                                    : 'border border-[#293552] bg-[#151E32] text-[#F8FAFC] hover:border-[#00D2FF]/60'
                                }`}
                              >
                                <span>{char.emoji}</span>
                                <span>{char.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {duplicateInSession && (
                        <div className="flex items-center gap-2 rounded-lg border border-[#FF3B30]/40 bg-[#FF3B30]/15 px-3 py-2 text-xs font-semibold text-[#F8FAFC]">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF3B30]" />
                          Este piloto já está na lista deste campeonato!
                        </div>
                      )}

                      {mainGrid.length >= activeChampionship.max_players && !duplicateInSession && (
                        <div className="flex items-center gap-2 rounded-lg border border-[#FACC15]/35 bg-[#FACC15]/10 px-3 py-2 text-xs font-semibold text-[#FACC15]">
                          <Sparkles className="h-4 w-4 shrink-0" />
                          As {activeChampionship.max_players} vagas estão cheias! Você entrará na{' '}
                          <strong className="text-white">Lista de Espera</strong>.
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={!canRegister}
                        className={`mk-btn-arcade flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                          willBeWaitlist
                            ? 'bg-[#FB923C] text-[#090D16]'
                            : 'bg-[#FF3B30] text-white'
                        }`}
                      >
                        <PlusCircle className="h-4 w-4" />
                        {willBeWaitlist
                          ? 'Entrar na Lista de Espera'
                          : `Entrar na Vaga #${nextAvailableSlot}`}
                      </button>
                    </form>
                  )}

                  {feedback && (
                    <div
                      className={`mt-3 rounded-lg border px-3 py-2.5 text-xs font-semibold ${
                        feedback.type === 'success'
                          ? 'border-[#00D2FF]/50 bg-[#00D2FF]/15 text-[#00D2FF]'
                          : 'border-[#FF3B30]/50 bg-[#FF3B30]/15 text-[#F8FAFC]'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}

                  <div className="mt-4 rounded-lg border border-[#293552] bg-[#151E32]/80 p-3 text-xs text-[#94A3B8]">
                    <div className="flex items-center gap-1.5 font-bold text-[#FACC15]">
                      <Lock className="h-3.5 w-3.5" />
                      Regra da Trava Automática
                    </div>
                    <p className="mt-1 leading-relaxed">
                      Após confirmar seu nome, a vaga fica travada. Caso precise desistir ou corrigir, solicite ao ADM.
                    </p>
                  </div>

                  {adminUser && (
                    <button
                      type="button"
                      onClick={() => onOpenAdminScores(activeChampionship.id)}
                      className="mk-btn-arcade mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#00D2FF]/50 bg-[#151E32] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#00D2FF]"
                    >
                      <Trophy className="h-4 w-4" />
                      ADM: Lançar Pontuação / Editar Sessão
                    </button>
                  )}
                </section>
              </div>

              {/* Coluna Direita: Lista de 12 Vagas + Lista de Espera */}
              <div className="space-y-4 lg:col-span-7">
                <section className="mk-card overflow-hidden rounded-xl">
                  <div className="flex items-center justify-between border-b border-[#293552] bg-[#151E32]/70 px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-[#00D2FF]" />
                      <h3 className="font-arcade text-lg text-[#F8FAFC]">
                        Grid Oficial ({mainGrid.length}/{activeChampionship.max_players})
                      </h3>
                    </div>
                    <span className="font-mono-num rounded border border-[#293552] bg-[#090D16] px-2.5 py-0.5 text-xs font-bold text-[#94A3B8]">
                      {formatTimeShort(activeChampionship.start_time)} –{' '}
                      {formatTimeShort(activeChampionship.end_time)}
                    </span>
                  </div>

                  <div className="grid gap-2 p-4 sm:grid-cols-2">
                    {Array.from({ length: activeChampionship.max_players }, (_, idx) => {
                      const slotNum = idx + 1;
                      const reg = mainGrid.find((r) => r.slot_position === slotNum);
                      const displayName = reg
                        ? playerMap.get(reg.player_id)?.name ?? reg.player_name_snapshot
                        : null;
                      const charMeta = reg
                        ? getCharacterMeta(
                            reg.character_name ?? playerMap.get(reg.player_id)?.favorite_character
                          )
                        : null;

                      return (
                        <div
                          key={slotNum}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2.5 transition ${
                            reg
                              ? 'border-[#293552] bg-[#151E32]/85'
                              : 'border-[#00D2FF]/35 bg-[#00D2FF]/5'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                                slotNum === 1
                                  ? 'bg-[#FACC15] text-[#090D16]'
                                  : slotNum === 2
                                    ? 'bg-[#CBD5E1] text-[#090D16]'
                                    : slotNum === 3
                                      ? 'bg-[#FB923C] text-[#090D16]'
                                      : reg
                                        ? 'bg-[#090D16] text-[#94A3B8]'
                                        : 'bg-[#00D2FF]/15 text-[#00D2FF]'
                              }`}
                            >
                              {slotNum}
                            </span>

                            {reg ? (
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-semibold text-[#F8FAFC]">
                                  {charMeta && <span className="mr-1">{charMeta.emoji}</span>}
                                  {displayName}
                                </p>
                                <p className="flex items-center gap-1 text-[11px] text-[#94A3B8]">
                                  <Lock className="h-3 w-3 text-[#00D2FF]" />
                                  {charMeta ? charMeta.name : 'Travado'}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs font-medium text-[#00D2FF]/80">
                                Vaga livre
                              </span>
                            )}
                          </div>

                          {reg && (
                            <div className="flex shrink-0 items-center gap-2">
                              {reg.score !== null && (
                                <span className="font-mono-num whitespace-nowrap rounded bg-[#00D2FF]/15 px-2 py-0.5 text-xs font-bold text-[#00D2FF]">
                                  {reg.score.toLocaleString('pt-BR')} pts
                                </span>
                              )}
                              {adminUser && (
                                <button
                                  type="button"
                                  onClick={() => onAdminRemoveRegistration(reg.id)}
                                  title="ADM: Remover participante"
                                  className="rounded border border-[#293552] p-1.5 text-[#FF3B30] hover:bg-[#FF3B30]/20"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {waitlist.length > 0 && (
                    <div className="border-t border-[#293552] bg-[#090D16]/50 p-4">
                      <h4 className="mb-2.5 flex items-center gap-2 font-mono-num text-xs font-bold uppercase tracking-wider text-[#FACC15]">
                        <Sparkles className="h-4 w-4" />
                        Lista de Espera / Reservas ({waitlist.length})
                      </h4>
                      <div className="space-y-2">
                        {waitlist.map((reg, idx) => {
                          const displayName =
                            playerMap.get(reg.player_id)?.name ?? reg.player_name_snapshot;
                          return (
                            <div
                              key={reg.id}
                              className="flex items-center justify-between rounded-lg border border-[#FACC15]/30 bg-[#151E32]/85 px-3 py-2"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="font-mono-num rounded bg-[#FACC15]/15 px-2 py-0.5 text-xs font-bold text-[#FACC15]">
                                  Reserva #{idx + 1}
                                </span>
                                <span className="text-[13px] font-semibold text-[#F8FAFC]">
                                  {displayName}
                                </span>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {reg.score !== null && (
                                  <span className="font-mono-num whitespace-nowrap rounded bg-[#00D2FF]/15 px-2 py-0.5 text-xs font-bold text-[#00D2FF]">
                                    {reg.score.toLocaleString('pt-BR')} pts
                                  </span>
                                )}
                                {adminUser && (
                                  <button
                                    type="button"
                                    onClick={() => onAdminRemoveRegistration(reg.id)}
                                    title="ADM: Remover da espera"
                                    className="rounded border border-[#293552] p-1.5 text-[#FF3B30] hover:bg-[#FF3B30]/20"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal de Confirmação */}
      {confirmModalOpen && activeChampionship && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/80 p-4 backdrop-blur-sm">
          <div className="mk-card w-full max-w-md rounded-xl border-[#00D2FF]/50 p-6 text-[#F8FAFC]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-[#00D2FF]/15 p-2 text-[#00D2FF]">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-arcade text-lg text-[#F8FAFC]">Confirmar Inscrição</h3>
                  <p className="text-xs text-[#94A3B8]">
                    {activeChampionship.title} • {formatTimeShort(activeChampionship.start_time)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="rounded-md p-1 text-[#94A3B8] hover:bg-[#151E32] hover:text-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-[#293552] bg-[#151E32] p-4">
              <p className="text-sm text-[#94A3B8]">
                Piloto: <strong className="text-[#F8FAFC]">{cleanDisplayName(nameInput)}</strong>
              </p>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Posição:{' '}
                <strong className="text-[#00D2FF]">
                  {willBeWaitlist
                    ? `Lista de Espera #${nextAvailableSlot - activeChampionship.max_players}`
                    : `Vaga #${nextAvailableSlot} de ${activeChampionship.max_players}`}
                </strong>
              </p>
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#FACC15]/30 bg-[#FACC15]/10 p-3 text-xs text-[#FACC15]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Após confirmar, seu nome ficará <strong className="text-white">travado</strong> nesta lista. Apenas o ADM poderá remover ou alterar.
              </span>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="flex-1 rounded-lg border border-[#293552] bg-[#151E32] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] hover:border-[#94A3B8]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmRegister}
                className="mk-btn-arcade flex-1 rounded-lg bg-[#00D2FF] px-4 py-2.5 text-sm font-bold text-[#090D16] disabled:opacity-50"
              >
                {submitting ? 'Salvando...' : 'Confirmar Vaga'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: Championship['status'] }) {
  if (status === 'open') {
    return (
      <span className="font-mono-num rounded bg-[#00D2FF]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#00D2FF]">
        Aberto
      </span>
    );
  }
  if (status === 'locked') {
    return (
      <span className="font-mono-num rounded bg-[#FACC15]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FACC15]">
        Travado
      </span>
    );
  }
  return (
    <span className="font-mono-num rounded bg-[#293552] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F8FAFC]">
      Finalizado
    </span>
  );
}
