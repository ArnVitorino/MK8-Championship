export function normalizeName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function cleanDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function formatTimeShort(timeStr: string): string {
  return timeStr.slice(0, 5);
}

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const SHORT_WEEKDAYS_PT = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'] as const;

export function formatDateBR(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const weekday = SHORT_WEEKDAYS_PT[d.getDay()];
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${weekday}, ${day}/${month}/${year}`;
}

export function formatHourTitle(startTime: string, endTime: string): string {
  const fmt = (t: string) => {
    const [h = '00', m = '00'] = t.slice(0, 5).split(':');
    return m === '00' ? `${h}h` : `${h}h${m}`;
  };
  return `${fmt(startTime)} às ${fmt(endTime)}`;
}

export function formatDateLongBR(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });
}

/** Retorna segunda-feira (00:00) e domingo (23:59) da semana de uma data */
export function getWeekRange(referenceDate: Date): {
  startKey: string;
  endKey: string;
  label: string;
} {
  const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const day = d.getDay(); // 0 = Dom, 1 = Seg ... 6 = Sáb
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const startFmt = monday.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const endFmt = sunday.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

  return {
    startKey: toDateKey(monday),
    endKey: toDateKey(sunday),
    label: `${startFmt} a ${endFmt}`,
  };
}

export function getMonthRange(year: number, monthIndex: number): {
  startKey: string;
  endKey: string;
  label: string;
} {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  const label = first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  return {
    startKey: toDateKey(first),
    endKey: toDateKey(last),
    label: label.charAt(0).toUpperCase() + label.slice(1),
  };
}

/** Gera todas as sessões padrão diárias (20h-21h, 21h-22h e 23h-00h) entre duas datas */
export function buildWeekdaySessions(
  startDate: Date,
  daysCount: number
): Array<{
  title: string;
  race_date: string;
  start_time: string;
  end_time: string;
  max_players: number;
  status: 'open';
  notes: string;
}> {
  const sessions: Array<{
    title: string;
    race_date: string;
    start_time: string;
    end_time: string;
    max_players: number;
    status: 'open';
    notes: string;
  }> = [];

  for (let i = 0; i < daysCount; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const dateKey = toDateKey(d);
    sessions.push(
      {
        title: 'Nintendo Switch Online 20h às 21h',
        race_date: dateKey,
        start_time: '20:00',
        end_time: '21:00',
        max_players: 12,
        status: 'open',
        notes: '150cc • Sala oficial das 20h às 21h',
      },
      {
        title: 'Nintendo Switch Online 21h às 22h',
        race_date: dateKey,
        start_time: '21:00',
        end_time: '22:00',
        max_players: 12,
        status: 'open',
        notes: '150cc • Sala oficial das 21h às 22h',
      },
      {
        title: 'Nintendo Switch Online 23h às 00h',
        race_date: dateKey,
        start_time: '23:00',
        end_time: '00:00',
        max_players: 12,
        status: 'open',
        notes: '150cc • Sala oficial das 23h às 00h',
      }
    );
  }

  return sessions;
}
