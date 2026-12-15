import type { AdminUser, Championship, ChampionshipStatus, Player, Registration } from '../types';
import { buildWeekdaySessions, cleanDisplayName, normalizeName, toDateKey } from './dateUtils';
import { isSupabaseConfigured, supabase } from './supabase';

const DEMO_STORAGE_KEY = 'mk8_cup_demo_v1';

interface DemoState {
  players: Player[];
  championships: Championship[];
  registrations: Registration[];
}

function createId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'id-' + Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}

function createSeedDemoState(): DemoState {
  const now = new Date();
  const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Volta até a segunda-feira da semana anterior para ter histórico no ranking semanal e mensal
  const day = baseDate.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const startRange = new Date(baseDate);
  startRange.setDate(baseDate.getDate() + diffToMonday - 7);

  const generated = buildWeekdaySessions(startRange, 28);
  const todayKey = toDateKey(baseDate);

  const championships: Championship[] = generated.map((item) => ({
    id: createId(),
    ...item,
    status: item.race_date < todayKey ? 'finished' : 'open',
    created_at: new Date().toISOString(),
  }));

  const sampleNames = [
    'Arnaldo',
    'Mariana',
    'Lucas Turbo',
    'Bia Yoshi',
    'Pedro Toad',
    'Rafael Bowser',
    'Carla Peach',
    'Matheus Luigi',
    'Gabriel DK',
    'Júlia Rosalina',
  ];

  const players: Player[] = sampleNames.map((name) => ({
    id: createId(),
    name,
    normalized_name: normalizeName(name),
    created_at: new Date().toISOString(),
  }));

  const registrations: Registration[] = [];

  // Popula algumas corridas passadas com pontuação para demonstrar os rankings
  const pastChamps = championships.filter((c) => c.race_date < todayKey).slice(-4);
  pastChamps.forEach((champ, cIdx) => {
    const sampleScores = [58, 52, 47, 44, 39, 34, 29, 24];
    players.slice(0, 8).forEach((p, pIdx) => {
      const shiftedScore = sampleScores[(pIdx + cIdx) % sampleScores.length] + ((cIdx * 3) % 7);
      registrations.push({
        id: createId(),
        championship_id: champ.id,
        player_id: p.id,
        player_name_snapshot: p.name,
        slot_position: pIdx + 1,
        is_waitlist: false,
        score: shiftedScore,
        locked: true,
        created_at: new Date().toISOString(),
      });
    });
  });

  // Popula algumas vagas na próxima corrida aberta de hoje (ou mais próxima)
  const nextOpen = championships.find((c) => c.race_date >= todayKey && c.status === 'open');
  if (nextOpen) {
    players.slice(0, 5).forEach((p, idx) => {
      registrations.push({
        id: createId(),
        championship_id: nextOpen.id,
        player_id: p.id,
        player_name_snapshot: p.name,
        slot_position: idx + 1,
        is_waitlist: false,
        score: null,
        locked: true,
        created_at: new Date().toISOString(),
      });
    });
  }

  return { players, championships, registrations };
}

function loadDemoState(): DemoState {
  const raw = localStorage.getItem(DEMO_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as DemoState;
    } catch {
      // ignore corrupted local storage
    }
  }
  const seeded = createSeedDemoState();
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveDemoState(state: DemoState): void {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
}

function resequenceDemoRegistrations(state: DemoState, championshipId: string): void {
  const champ = state.championships.find((c) => c.id === championshipId);
  const maxPlayers = champ?.max_players ?? 12;
  const list = state.registrations
    .filter((r) => r.championship_id === championshipId)
    .sort((a, b) => a.slot_position - b.slot_position || a.created_at.localeCompare(b.created_at));

  list.forEach((reg, idx) => {
    reg.slot_position = idx + 1;
    reg.is_waitlist = idx + 1 > maxPlayers;
  });
}

export async function fetchAllData(): Promise<{
  players: Player[];
  championships: Championship[];
  registrations: Registration[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    return {
      players: [...state.players].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      championships: [...state.championships].sort(
        (a, b) => a.race_date.localeCompare(b.race_date) || a.start_time.localeCompare(b.start_time)
      ),
      registrations: [...state.registrations].sort((a, b) => a.slot_position - b.slot_position),
    };
  }

  const [playersRes, champsRes, regsRes] = await Promise.all([
    supabase.from('players').select('*').order('name', { ascending: true }),
    supabase
      .from('championships')
      .select('*')
      .order('race_date', { ascending: true })
      .order('start_time', { ascending: true }),
    supabase.from('registrations').select('*').order('slot_position', { ascending: true }),
  ]);

  if (playersRes.error) throw playersRes.error;
  if (champsRes.error) throw champsRes.error;
  if (regsRes.error) throw regsRes.error;

  return {
    players: playersRes.data ?? [],
    championships: champsRes.data ?? [],
    registrations: regsRes.data ?? [],
  };
}

export async function registerPlayerInChampionship(
  championshipId: string,
  rawName: string,
  isAdminAction = false,
  characterName?: string | null
): Promise<{ registration: Registration; player: Player }> {
  const displayName = cleanDisplayName(rawName);
  const norm = normalizeName(displayName);

  if (displayName.length < 2 || displayName.length > 32) {
    throw new Error('O nome do piloto deve ter entre 2 e 32 caracteres.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    const champ = state.championships.find((c) => c.id === championshipId);
    if (!champ) throw new Error('Campeonato não encontrado.');
    if (champ.status !== 'open' && !isAdminAction) {
      throw new Error('As inscrições para este campeonato estão fechadas.');
    }

    let player = state.players.find((p) => p.normalized_name === norm);
    if (!player) {
      player = {
        id: createId(),
        name: displayName,
        normalized_name: norm,
        favorite_character: characterName ?? null,
        created_at: new Date().toISOString(),
      };
      state.players.push(player);
    } else if (characterName) {
      player.favorite_character = characterName;
    }

    const already = state.registrations.find(
      (r) => r.championship_id === championshipId && r.player_id === player!.id
    );
    if (already) {
      throw new Error(`"${player.name}" já está inscrito neste campeonato!`);
    }

    const existingInChamp = state.registrations.filter((r) => r.championship_id === championshipId);
    const nextSlot = existingInChamp.reduce((max, r) => Math.max(max, r.slot_position), 0) + 1;

    const registration: Registration = {
      id: createId(),
      championship_id: championshipId,
      player_id: player.id,
      player_name_snapshot: player.name,
      slot_position: nextSlot,
      is_waitlist: nextSlot > champ.max_players,
      score: null,
      character_name: characterName ?? player.favorite_character ?? null,
      locked: true,
      created_at: new Date().toISOString(),
    };

    state.registrations.push(registration);
    saveDemoState(state);
    return { registration, player };
  }

  // Busca ou cria piloto mantendo consistência pelo normalized_name
  const { data: existingPlayer, error: findErr } = await supabase
    .from('players')
    .select('*')
    .eq('normalized_name', norm)
    .maybeSingle();

  if (findErr) throw findErr;

  let player: Player;
  if (existingPlayer) {
    player = existingPlayer;
  } else {
    const { data: createdPlayer, error: createPlayerErr } = await supabase
      .from('players')
      .insert({
        name: displayName,
        normalized_name: norm,
        favorite_character: characterName ?? null,
      })
      .select()
      .single();

    if (createPlayerErr) {
      // Trata possível race condition de criação simultânea
      const { data: retryPlayer } = await supabase
        .from('players')
        .select('*')
        .eq('normalized_name', norm)
        .maybeSingle();
      if (!retryPlayer) throw createPlayerErr;
      player = retryPlayer;
    } else {
      player = createdPlayer;
    }
  }

  const { data: regData, error: regErr } = await supabase
    .from('registrations')
    .insert({
      championship_id: championshipId,
      player_id: player.id,
      player_name_snapshot: player.name,
      character_name: characterName ?? player.favorite_character ?? null,
    })
    .select()
    .single();

  if (regErr) {
    if (regErr.code === '23505') {
      throw new Error(`"${player.name}" já está inscrito neste campeonato!`);
    }
    throw new Error(regErr.message || 'Erro ao realizar inscrição.');
  }

  return { registration: regData, player };
}

// ============================================================================
// AÇÕES EXCLUSIVAS DO ADM
// ============================================================================

export async function getCurrentAdmin(): Promise<AdminUser | null> {
  if (!isSupabaseConfigured || !supabase) {
    const demoAdmin = sessionStorage.getItem('mk8_demo_admin');
    return demoAdmin ? { id: 'demo-admin', email: demoAdmin } : null;
  }

  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) return null;

  const { data: adminRow } = await supabase
    .from('admins')
    .select('user_id, email')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!adminRow) return null;
  return { id: user.id, email: adminRow.email };
}

export async function signInAdmin(password: string): Promise<AdminUser> {
  if (!isSupabaseConfigured || !supabase) {
    if (password.trim() === 'ADMK8') {
      sessionStorage.setItem('mk8_demo_admin', 'ADM');
      return { id: 'demo-admin', email: 'ADM' };
    }
    throw new Error('Senha ADM incorreta. A senha padrão é ADMK8.');
  }

  const adminEmail =
    (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim() || 'adm@mk8.cup';

  const { data, error } = await supabase.auth.signInWithPassword({
    email: adminEmail,
    password,
  });
  if (error || !data.user) {
    throw new Error('Senha ADM inválida.');
  }

  const { data: adminRow, error: adminErr } = await supabase
    .from('admins')
    .select('user_id, email')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    await supabase.auth.signOut();
    throw new Error('Esta conta não tem permissão de ADM na tabela public.admins.');
  }

  return { id: data.user.id, email: adminRow.email };
}

export async function signOutAdmin(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    sessionStorage.removeItem('mk8_demo_admin');
    return;
  }
  await supabase.auth.signOut();
}

export async function createChampionship(input: {
  title: string;
  race_date: string;
  start_time: string;
  end_time: string;
  max_players: number;
  status: ChampionshipStatus;
  notes: string;
}): Promise<Championship> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    const dup = state.championships.find(
      (c) => c.race_date === input.race_date && c.start_time.slice(0, 5) === input.start_time.slice(0, 5)
    );
    if (dup) {
      throw new Error('Já existe um campeonato cadastrado nessa mesma data e horário.');
    }
    const created: Championship = {
      id: createId(),
      ...input,
      created_at: new Date().toISOString(),
    };
    state.championships.push(created);
    saveDemoState(state);
    return created;
  }

  const { data, error } = await supabase.from('championships').insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function generateWeekdaySchedule(daysCount: number): Promise<number> {
  const today = new Date();
  const batch = buildWeekdaySessions(today, daysCount);

  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    let added = 0;
    for (const item of batch) {
      const exists = state.championships.some(
        (c) => c.race_date === item.race_date && c.start_time.slice(0, 5) === item.start_time
      );
      if (!exists) {
        state.championships.push({
          id: createId(),
          ...item,
          created_at: new Date().toISOString(),
        });
        added++;
      }
    }
    saveDemoState(state);
    return added;
  }

  const { data, error } = await supabase
    .from('championships')
    .upsert(batch, { onConflict: 'race_date,start_time', ignoreDuplicates: true })
    .select();

  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}

export async function updateChampionship(
  id: string,
  patch: Partial<Pick<Championship, 'title' | 'race_date' | 'start_time' | 'end_time' | 'max_players' | 'status' | 'notes'>>
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    const idx = state.championships.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Campeonato não encontrado.');
    state.championships[idx] = { ...state.championships[idx], ...patch };
    resequenceDemoRegistrations(state, id);
    saveDemoState(state);
    return;
  }

  const { error } = await supabase.from('championships').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteChampionship(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    state.championships = state.championships.filter((c) => c.id !== id);
    state.registrations = state.registrations.filter((r) => r.championship_id !== id);
    saveDemoState(state);
    return;
  }

  const { error } = await supabase.from('championships').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteChampionships(ids: string[]): Promise<void> {
  if (ids.length === 0) return;

  if (!isSupabaseConfigured || !supabase) {
    const idSet = new Set(ids);
    const state = loadDemoState();
    state.championships = state.championships.filter((c) => !idSet.has(c.id));
    state.registrations = state.registrations.filter((r) => !idSet.has(r.championship_id));
    saveDemoState(state);
    return;
  }

  const { error } = await supabase.from('championships').delete().in('id', ids);
  if (error) throw new Error(error.message);
}

export async function adminRemoveRegistration(registrationId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    const target = state.registrations.find((r) => r.id === registrationId);
    if (!target) return;
    state.registrations = state.registrations.filter((r) => r.id !== registrationId);
    resequenceDemoRegistrations(state, target.championship_id);
    saveDemoState(state);
    return;
  }

  const { error } = await supabase.from('registrations').delete().eq('id', registrationId);
  if (error) throw new Error(error.message);
}

export async function adminReplaceRegistrationPlayer(
  registrationId: string,
  newNameRaw: string
): Promise<void> {
  const newName = cleanDisplayName(newNameRaw);
  const norm = normalizeName(newName);
  if (newName.length < 2 || newName.length > 32) {
    throw new Error('O nome deve ter entre 2 e 32 caracteres.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    const reg = state.registrations.find((r) => r.id === registrationId);
    if (!reg) throw new Error('Inscrição não encontrada.');

    let player = state.players.find((p) => p.normalized_name === norm);
    if (!player) {
      player = {
        id: createId(),
        name: newName,
        normalized_name: norm,
        created_at: new Date().toISOString(),
      };
      state.players.push(player);
    }

    const duplicate = state.registrations.find(
      (r) => r.championship_id === reg.championship_id && r.player_id === player!.id && r.id !== reg.id
    );
    if (duplicate) {
      throw new Error(`"${player.name}" já está nessa lista.`);
    }

    reg.player_id = player.id;
    reg.player_name_snapshot = player.name;
    saveDemoState(state);
    return;
  }

  const { data: existingPlayer } = await supabase
    .from('players')
    .select('*')
    .eq('normalized_name', norm)
    .maybeSingle();

  let playerId = existingPlayer?.id;
  let finalName = existingPlayer?.name;

  if (!playerId) {
    const { data: inserted, error: insErr } = await supabase
      .from('players')
      .insert({ name: newName, normalized_name: norm })
      .select()
      .single();
    if (insErr) throw new Error(insErr.message);
    playerId = inserted.id;
    finalName = inserted.name;
  }

  const { error } = await supabase
    .from('registrations')
    .update({ player_id: playerId, player_name_snapshot: finalName })
    .eq('id', registrationId);

  if (error) {
    if (error.code === '23505') {
      throw new Error(`"${finalName}" já está nessa lista.`);
    }
    throw new Error(error.message);
  }
}

export async function adminSaveScores(
  championshipId: string,
  scoresByRegistrationId: Record<string, number | null>,
  markFinished: boolean
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    for (const reg of state.registrations) {
      if (reg.championship_id === championshipId && reg.id in scoresByRegistrationId) {
        reg.score = scoresByRegistrationId[reg.id];
      }
    }
    if (markFinished) {
      const champ = state.championships.find((c) => c.id === championshipId);
      if (champ) champ.status = 'finished';
    }
    saveDemoState(state);
    return;
  }

  const updates = Object.entries(scoresByRegistrationId).map(([id, score]) =>
    supabase!.from('registrations').update({ score }).eq('id', id)
  );
  const results = await Promise.all(updates);
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);

  if (markFinished) {
    const { error: statusErr } = await supabase
      .from('championships')
      .update({ status: 'finished' })
      .eq('id', championshipId);
    if (statusErr) throw new Error(statusErr.message);
  }
}

export async function adminRenamePlayer(playerId: string, newNameRaw: string): Promise<void> {
  const newName = cleanDisplayName(newNameRaw);
  const norm = normalizeName(newName);
  if (newName.length < 2 || newName.length > 32) {
    throw new Error('O nome do piloto deve ter entre 2 e 32 caracteres.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    const conflict = state.players.find((p) => p.normalized_name === norm && p.id !== playerId);
    if (conflict) {
      throw new Error(`Já existe um piloto chamado "${conflict.name}". Use a opção Unificar.`);
    }
    const target = state.players.find((p) => p.id === playerId);
    if (!target) throw new Error('Piloto não encontrado.');
    target.name = newName;
    target.normalized_name = norm;
    state.registrations.forEach((r) => {
      if (r.player_id === playerId) r.player_name_snapshot = newName;
    });
    saveDemoState(state);
    return;
  }

  const { error } = await supabase
    .from('players')
    .update({ name: newName, normalized_name: norm })
    .eq('id', playerId);

  if (error) {
    if (error.code === '23505') {
      throw new Error('Já existe outro piloto com esse nome. Use "Unificar Pilotos".');
    }
    throw new Error(error.message);
  }
}

export async function adminMergePlayers(sourceId: string, targetId: string): Promise<void> {
  if (sourceId === targetId) return;

  if (!isSupabaseConfigured || !supabase) {
    const state = loadDemoState();
    const target = state.players.find((p) => p.id === targetId);
    if (!target) throw new Error('Piloto destino não encontrado.');

    const targetChampIds = new Set(
      state.registrations.filter((r) => r.player_id === targetId).map((r) => r.championship_id)
    );

    state.registrations = state.registrations.filter(
      (r) => !(r.player_id === sourceId && targetChampIds.has(r.championship_id))
    );

    state.registrations.forEach((r) => {
      if (r.player_id === sourceId) {
        r.player_id = targetId;
        r.player_name_snapshot = target.name;
      }
    });

    state.players = state.players.filter((p) => p.id !== sourceId);
    saveDemoState(state);
    return;
  }

  const { error } = await supabase.rpc('merge_players', {
    source_player_id: sourceId,
    target_player_id: targetId,
  });
  if (error) throw new Error(error.message);
}

export function resetDemoData(): void {
  if (!isSupabaseConfigured) {
    const seeded = createSeedDemoState();
    saveDemoState(seeded);
  }
}
