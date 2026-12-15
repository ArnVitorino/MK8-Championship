export interface MkCharacter {
  id: string;
  name: string;
  emoji: string;
  accent: string;
}

export const MK_CHARACTERS: MkCharacter[] = [
  { id: 'mario', name: 'Mario', emoji: '🔴', accent: '#EF4444' },
  { id: 'luigi', name: 'Luigi', emoji: '🟢', accent: '#22C55E' },
  { id: 'peach', name: 'Peach', emoji: '👑', accent: '#EC4899' },
  { id: 'yoshi', name: 'Yoshi', emoji: '🦖', accent: '#10B981' },
  { id: 'bowser', name: 'Bowser', emoji: '🔥', accent: '#F97316' },
  { id: 'toad', name: 'Toad', emoji: '🍄', accent: '#3B82F6' },
  { id: 'rosalina', name: 'Rosalina', emoji: '✨', accent: '#06B6D4' },
  { id: 'link', name: 'Link', emoji: '🛡️', accent: '#0EA5E9' },
  { id: 'shyguy', name: 'Shy Guy', emoji: '🎭', accent: '#F43F5E' },
  { id: 'waluigi', name: 'Waluigi', emoji: '💜', accent: '#A855F7' },
  { id: 'dk', name: 'Donkey Kong', emoji: '🍌', accent: '#EAB308' },
  { id: 'daisy', name: 'Daisy', emoji: '🌼', accent: '#F59E0B' },
  { id: 'kingboo', name: 'Rei Bu', emoji: '👻', accent: '#CBD5E1' },
  { id: 'inkling', name: 'Inkling', emoji: '🦑', accent: '#FB7185' },
  { id: 'koopa', name: 'Koopa', emoji: '🐢', accent: '#84CC16' },
  { id: 'toadette', name: 'Toadette', emoji: '🎀', accent: '#F472B6' },
];

export function getCharacterMeta(name?: string | null): MkCharacter | null {
  if (!name) return null;
  const lower = name.trim().toLowerCase();
  return MK_CHARACTERS.find((c) => c.name.toLowerCase() === lower || c.id === lower) ?? null;
}
