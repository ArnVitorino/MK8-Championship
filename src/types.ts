export type ChampionshipStatus = 'open' | 'locked' | 'finished';

export type RankingSlotFilter = 'all' | '20:00' | '21:00' | '23:00';

export interface Player {
  id: string;
  name: string;
  normalized_name: string;
  favorite_character?: string | null;
  created_at: string;
}

export interface Championship {
  id: string;
  title: string;
  race_date: string; // YYYY-MM-DD
  start_time: string; // HH:MM or HH:MM:SS
  end_time: string; // HH:MM or HH:MM:SS
  max_players: number;
  status: ChampionshipStatus;
  notes: string;
  created_at: string;
}

export interface Registration {
  id: string;
  championship_id: string;
  player_id: string;
  player_name_snapshot: string;
  slot_position: number;
  is_waitlist: boolean;
  score: number | null;
  character_name?: string | null;
  locked: boolean;
  created_at: string;
}

export interface RankingEntry {
  playerId: string;
  playerName: string;
  totalPoints: number;
  racesPlayed: number;
  bestScore: number;
  averageScore: number;
  position: number;
  favoriteCharacter?: string | null;
}

export type AppTab = 'daily' | 'calendar' | 'weekly' | 'monthly' | 'admin';

export interface AdminUser {
  id: string;
  email: string;
}
