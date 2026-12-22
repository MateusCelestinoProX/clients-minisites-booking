import type { MinisiteTenant } from '../lib/minisites';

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

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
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

export function generateDaySlots(day: Date, tenant: MinisiteTenant, durationMin: number): SlotItem[] {
  const now = new Date();
  const items: SlotItem[] = [];
  const step = Math.max(20, Math.min(60, tenant.slotMin || 30));
  const startTotal = tenant.startHour * 60;
  const endTotal = tenant.endHour * 60;

  for (let mins = startTotal; mins + durationMin <= endTotal; mins += step) {
    const h = Math.floor(mins / 60);
    const mi = mins % 60;
    const slotStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, mi, 0, 0);
    const slotEnd = new Date(slotStart.getTime() + durationMin * 60 * 1000);
    const label = `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    const period: SlotItem['period'] = h < 12 ? 'manha' : h < 18 ? 'tarde' : 'noite';
    // Respect working days and 30min lead buffer for today
    const available =
      tenant.workingDays.includes(day.getDay()) &&
      slotStart.getTime() > now.getTime() + 30 * 60 * 1000;
    items.push({ label, start: slotStart, end: slotEnd, period, available });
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
