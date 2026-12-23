import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const BARBER_ADMIN_API_BASE = 'https://barber-schedule-admin.vercel.app/api';

export interface BusySlot {
  start_at: string;
  end_at: string;
}

export interface RemoteScheduleConfig {
  days?: number[];
  start?: string;
  end?: string;
  slot_min?: number;
  lunch_enabled?: boolean;
  lunch_start?: string;
  lunch_end?: string;
}

export interface TenantService {
  id: string;
  name: string;
  description: string;
  durationMin: number;
  priceLabel: string;
}

export type SlotInterval = 15 | 30 | 45 | 60;

export const SLOT_INTERVALS: SlotInterval[] = [15, 30, 45, 60];

export interface MinisiteTenant {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  address: string;
  category: 'barber' | 'tattoo' | 'other';
  accentHex: string;
  accentSoft: string;
  bookingEnabled: boolean;
  workingDays: number[]; // 0=Dom .. 6=Sab
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  startHour: number;
  endHour: number;
  slotMin: SlotInterval;
  lunchEnabled: boolean;
  lunchStart: string; // "HH:MM"
  lunchEnd: string; // "HH:MM"
  services: TenantService[];
  siteUrl: string;
}

export interface MinisiteLead {
  id: string;
  tenant_id: string;
  tenant_slug: string;
  name: string;
  phone: string;
  email: string | null;
  service_name: string;
  notes: string;
  preferred_date: string | null;
  preferred_time: string | null;
  status: 'new' | 'confirmed' | 'completed' | 'cancelled';
  source: string;
  created_at: string;
}

export interface MinisiteBooking {
  id: string;
  tenant_id: string;
  tenant_slug: string;
  guest_name: string;
  guest_phone: string;
  guest_email: string | null;
  service_name: string;
  start_at: string;
  end_at: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  notes: string;
  created_at: string;
}

const SB_URL = (import.meta.env.VITE_CLIENTS_MINISITES_URL as string | undefined)?.trim() || '';
const SB_KEY = (import.meta.env.VITE_CLIENTS_MINISITES_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(SB_URL && SB_KEY);

let cached: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cached) {
    cached = createClient(SB_URL, SB_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return cached;
}

export const DEFAULT_TENANTS: MinisiteTenant[] = [
  {
    id: 'local-barber-schedule',
    slug: 'barber-schedule',
    name: 'Barber Studio',
    tagline: 'Corte preciso, navalha afiada e agendamento direto sem espera.',
    address: 'Av. Pref. Alberto Moura, 21500 · Sete Lagoas/MG',
    category: 'barber',
    accentHex: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.16)',
    bookingEnabled: true,
    workingDays: [2, 3, 4, 5, 6],
    startTime: '09:00',
    endTime: '20:00',
    startHour: 9,
    endHour: 20,
    slotMin: 30,
    lunchEnabled: true,
    lunchStart: '12:00',
    lunchEnd: '13:30',
    siteUrl: 'https://barber-studio-schedule.vercel.app/',
    services: [
      { id: 'fade', name: 'Corte Degradê', description: 'Taper, low, mid ou high fade na régua com acabamento na navalha.', durationMin: 40, priceLabel: 'Sem pagamento online' },
      { id: 'combo', name: 'Corte + Barba', description: 'Degradê completo + alinhamento de barba com toalha quente.', durationMin: 60, priceLabel: 'Sem pagamento online' },
      { id: 'freestyle', name: 'Freestyle & Navalhado', description: 'Desenho autoral, riscos geométricos e acabamento premium.', durationMin: 50, priceLabel: 'Sem pagamento online' },
      { id: 'finish', name: 'Barba & Acabamento', description: 'Pezinho, contorno e hidratação rápida.', durationMin: 30, priceLabel: 'Sem pagamento online' },
    ],
  },
  {
    id: 'local-tattoo-schedule',
    slug: 'tattoo-schedule',
    name: 'Ink Studio Tattoo',
    tagline: 'Sessões exclusivas, avaliação de proporção e briefing completo.',
    address: 'Sete Lagoas/MG · Atendimento com hora marcada',
    category: 'tattoo',
    accentHex: '#ef4444',
    accentSoft: 'rgba(239, 68, 68, 0.16)',
    bookingEnabled: true,
    workingDays: [1, 2, 3, 4, 5, 6],
    startTime: '10:00',
    endTime: '20:00',
    startHour: 10,
    endHour: 20,
    slotMin: 60,
    lunchEnabled: true,
    lunchStart: '12:00',
    lunchEnd: '13:30',
    siteUrl: 'https://tatuador-studio-pro-schedule.vercel.app/',
    services: [
      { id: 'briefing', name: 'Avaliação & Briefing', description: 'Alinhamento de arte, local do corpo, tamanho e orçamento.', durationMin: 30, priceLabel: 'Sem compromisso' },
      { id: 'sleeve', name: 'Sessão Fechamento', description: 'Sessão dedicada para braço, perna, costas ou projeto contínuo.', durationMin: 120, priceLabel: 'Sob avaliação' },
      { id: 'flash', name: 'Flash / Minimalista', description: 'Traço fino, lettering ou arte autoral de pequeno/médio porte.', durationMin: 60, priceLabel: 'Sob avaliação' },
      { id: 'touchup', name: 'Retoque', description: 'Revisão e reforço de pigmento após cicatrização.', durationMin: 45, priceLabel: 'Pós-sessão' },
    ],
  },
];

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function normalizeSlotInterval(val: unknown, fallback: SlotInterval): SlotInterval {
  const n = Number(val);
  return SLOT_INTERVALS.includes(n as SlotInterval) ? (n as SlotInterval) : fallback;
}

function normalizeTimeStr(val: unknown, fallback: string): string {
  return typeof val === 'string' && TIME_RE.test(val) ? val : fallback;
}

function parseHour(timeStr: string, fallback: number): number {
  const h = Number(timeStr.split(':')[0]);
  return Number.isInteger(h) && h >= 0 && h <= 23 ? h : fallback;
}

export function applyRemoteConfig(base: MinisiteTenant, wh: RemoteScheduleConfig | null | undefined): MinisiteTenant {
  if (!wh || typeof wh !== 'object') return base;
  const startTime = normalizeTimeStr(wh.start, base.startTime);
  const endTime = normalizeTimeStr(wh.end, base.endTime);
  const rawDays = Array.isArray(wh.days)
    ? Array.from(new Set(wh.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort((a, b) => a - b)
    : base.workingDays;
  return {
    ...base,
    workingDays: rawDays.length > 0 ? rawDays : base.workingDays,
    startTime,
    endTime,
    startHour: parseHour(startTime, base.startHour),
    endHour: parseHour(endTime, base.endHour),
    slotMin: normalizeSlotInterval(wh.slot_min, base.slotMin),
    lunchEnabled: typeof wh.lunch_enabled === 'boolean' ? wh.lunch_enabled : base.lunchEnabled,
    lunchStart: normalizeTimeStr(wh.lunch_start, base.lunchStart),
    lunchEnd: normalizeTimeStr(wh.lunch_end, base.lunchEnd),
  };
}

export async function fetchBarberAvailability(): Promise<{ config: RemoteScheduleConfig; busySlots: BusySlot[] } | null> {
  try {
    const res = await fetch(`${BARBER_ADMIN_API_BASE}/availability`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok) return null;
    return {
      config: (data.config || {}) as RemoteScheduleConfig,
      busySlots: Array.isArray(data.busySlots) ? (data.busySlots as BusySlot[]) : [],
    };
  } catch {
    return null;
  }
}

export async function loadTenants(): Promise<MinisiteTenant[]> {
  try {
    const sb = getSupabase();
    if (!sb) return DEFAULT_TENANTS;
    const { data, error } = await sb
      .from('minisite_tenants')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true });
    if (error || !data || data.length === 0) return DEFAULT_TENANTS;

    return data.map((row) => {
      const base = DEFAULT_TENANTS.find((d) => d.slug === row.slug) ?? DEFAULT_TENANTS[0];
      const wh = (row.working_hours_json || {}) as RemoteScheduleConfig;
      const rawHex = String(row.accent_hex || '').trim();
      const hex = HEX_RE.test(rawHex) ? rawHex : base.accentHex;
      const configured = applyRemoteConfig(base, wh);
      return {
        ...configured,
        id: String(row.id),
        slug: String(row.slug),
        name: String(row.name || base.name),
        category: (row.category as MinisiteTenant['category']) || base.category,
        accentHex: hex,
        accentSoft: `${hex}28`,
        bookingEnabled: Boolean(row.booking_enabled ?? true),
        siteUrl: String((row.metadata as Record<string, unknown> | undefined)?.site_url || base.siteUrl),
      };
    });
  } catch {
    return DEFAULT_TENANTS;
  }
}

export function formatPhoneBR(raw: string): string {
  const d = raw.replace(/\D+/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
