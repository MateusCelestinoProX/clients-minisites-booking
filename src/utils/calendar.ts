import type { BusySlot, MinisiteTenant } from '../lib/minisites';

export interface SlotItem {
  label: string;
  start: Date;
  end: Date;
  period: 'manha' | 'tarde' | 'noite';
  available: boolean;
}

export const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Brasil (America/Sao_Paulo) não adota horário de verão desde 2019 (UTC-03:00 fixo).
const BRT_OFFSET_MS = 3 * 60 * 60 * 1000;

export function getBrtParts(d: Date): { year: number; month: number; day: number; hour: number; minute: number; dayOfWeek: number } {
  const shifted = new Date(d.getTime() - BRT_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    dayOfWeek: shifted.getUTCDay(),
  };
}

export function createBrtDate(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  return new Date(Date.UTC(year, month, day, hour + 3, minute, 0, 0));
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function getTodayBrt(): Date {
  const p = getBrtParts(new Date());
  return new Date(p.year, p.month, p.day);
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function buildMonthGrid(monthCursor: Date): Date[] {
  const y = monthCursor.getFullYear();
  const m = monthCursor.getMonth();
  const first = new Date(y, m, 1);
  const start = new Date(y, m, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatLongDatePt(d: Date): string {
  return d.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });
}

export function formatTimeBrt(d: Date): string {
  return d.toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toMinutes(hhmm: string, fallback: number): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return fallback;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function generateDaySlots(
  day: Date,
  tenant: MinisiteTenant,
  durationMin: number,
  busySlots: BusySlot[] = [],
): SlotItem[] {
  const nowMs = Date.now();
  const items: SlotItem[] = [];
  const allowedSteps = [15, 30, 45, 60];
  const step = allowedSteps.includes(tenant.slotMin) ? tenant.slotMin : 30;
  const startTotal = toMinutes(tenant.startTime, tenant.startHour * 60);
  const endTotal = toMinutes(tenant.endTime, tenant.endHour * 60);
  const lunchStart = toMinutes(tenant.lunchStart, 12 * 60);
  const lunchEnd = toMinutes(tenant.lunchEnd, 13 * 60 + 30);
  const dayOpen = tenant.workingDays.includes(day.getDay());

  if (!dayOpen || endTotal <= startTotal) return items;

  const busyRanges = busySlots
    .map((b) => [new Date(b.start_at).getTime(), new Date(b.end_at).getTime()] as const)
    .filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && e > s);

  for (let mins = startTotal; mins + durationMin <= endTotal; mins += step) {
    const overlapsLunch = tenant.lunchEnabled && lunchEnd > lunchStart && mins < lunchEnd && mins + durationMin > lunchStart;
    if (overlapsLunch) continue;
    const h = Math.floor(mins / 60);
    const mi = mins % 60;
    const slotStart = createBrtDate(day.getFullYear(), day.getMonth(), day.getDate(), h, mi);
    const slotEnd = new Date(slotStart.getTime() + durationMin * 60 * 1000);
    const label = `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    const period: SlotItem['period'] = h < 12 ? 'manha' : h < 18 ? 'tarde' : 'noite';
    const slotStartMs = slotStart.getTime();
    const slotEndMs = slotEnd.getTime();
    const isPastBuffer = slotStartMs <= nowMs + 30 * 60 * 1000;
    const isOccupied = busyRanges.some(([bs, be]) => slotStartMs < be && slotEndMs > bs);
    items.push({ label, start: slotStart, end: slotEnd, period, available: !isPastBuffer && !isOccupied });
  }
  return items;
}

export function buildGoogleCalendarUrl(title: string, details: string, location: string, start: Date, end: Date): string {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${fmt(start)}/${fmt(end)}`,
    details,
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsFile(title: string, details: string, location: string, start: Date, end: Date, filename: string): void {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Clients Minisites//Liquid Glass Schedule//PT-BR',
    'BEGIN:VEVENT',
    `UID:${Date.now()}@clients-minisites`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(details)}`,
    `LOCATION:${esc(location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
