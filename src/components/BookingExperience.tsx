import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  Scissors,
  Sparkles,
} from 'lucide-react';
import {
  BARBER_ADMIN_API_BASE,
  applyRemoteConfig,
  fetchBarberAvailability,
  formatPhoneBR,
  getSupabase,
  isSupabaseConfigured,
  type BusySlot,
  type MinisiteTenant,
} from '../lib/minisites';
import {
  buildGoogleCalendarUrl,
  buildMonthGrid,
  downloadIcsFile,
  formatLongDatePt,
  formatTimeBrt,
  generateDaySlots,
  getBrtParts,
  getTodayBrt,
  isSameDay,
  MONTHS_PT,
  toIsoDate,
  WEEKDAYS_SHORT,
  type SlotItem,
} from '../utils/calendar';

function findNextOpenDay(base: Date, workingDays: number[]): Date {
  for (let i = 0; i < 14; i++) {
    const candidate = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    if (workingDays.includes(candidate.getDay())) return candidate;
  }
  return base;
}

export function BookingExperience({ tenant }: { tenant: MinisiteTenant }) {
  const today = useMemo(() => getTodayBrt(), []);
  const [effectiveTenant, setEffectiveTenant] = useState<MinisiteTenant>(tenant);
  const [busySlots, setBusySlots] = useState<BusySlot[]>([]);

  useEffect(() => {
    setEffectiveTenant((prev) => ({
      ...tenant,
      workingDays: tenant.workingDays,
      startTime: tenant.startTime,
      endTime: tenant.endTime,
      startHour: tenant.startHour,
      endHour: tenant.endHour,
      slotMin: tenant.slotMin,
      lunchEnabled: tenant.lunchEnabled,
      lunchStart: tenant.lunchStart,
      lunchEnd: tenant.lunchEnd,
      id: tenant.id || prev.id,
    }));
  }, [tenant]);

  const refreshBarberAvailability = useCallback(async () => {
    if (tenant.slug !== 'barber-schedule') return;
    const avail = await fetchBarberAvailability();
    if (!avail) return;
    setEffectiveTenant((prev) => applyRemoteConfig(prev, avail.config));
    setBusySlots(avail.busySlots);
  }, [tenant.slug]);

  useEffect(() => {
    void refreshBarberAvailability();
  }, [refreshBarberAvailability]);

  const [monthCursor, setMonthCursor] = useState<Date>(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState<Date>(() => {
    const nowBrt = getBrtParts(new Date());
    const cutoffHour = Math.max(0, tenant.endHour - 1);
    const base =
      nowBrt.hour >= cutoffHour
        ? new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
        : today;
    return findNextOpenDay(base, tenant.workingDays);
  });

  // Revalida o dia selecionado quando os dias úteis chegam do servidor
  useEffect(() => {
    if (!effectiveTenant.workingDays.includes(selectedDay.getDay())) {
      const next = findNextOpenDay(selectedDay >= today ? selectedDay : today, effectiveTenant.workingDays);
      setSelectedDay(next);
      setSelectedSlot(null);
      setStep('slots');
      if (next.getMonth() !== monthCursor.getMonth() || next.getFullYear() !== monthCursor.getFullYear()) {
        setMonthCursor(new Date(next.getFullYear(), next.getMonth(), 1));
      }
    }
  }, [effectiveTenant.workingDays, selectedDay, today, monthCursor]);

  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);
  const [step, setStep] = useState<'slots' | 'form'>('slots');

  const [guestName, setGuestName] = useState(() => {
    try { return new URLSearchParams(window.location.search).get('nome') || ''; } catch { return ''; }
  });
  const [guestPhone, setGuestPhone] = useState(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get('tel') || '';
      return raw ? formatPhoneBR(raw) : '';
    } catch { return ''; }
  });
  const [guestNotes, setGuestNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    name: string;
    durationMin: number;
    start: Date;
    end: Date;
    persisted: boolean;
  } | null>(null);

  const bookingDurationMin = effectiveTenant.slotMin;

  const monthCells = useMemo(() => buildMonthGrid(monthCursor), [monthCursor]);

  const slots = useMemo(
    () => generateDaySlots(selectedDay, effectiveTenant, bookingDurationMin, busySlots),
    [selectedDay, effectiveTenant, bookingDurationMin, busySlots],
  );

  const groupedSlots = useMemo(() => {
    const avail = slots.filter((s) => s.available);
    return {
      manha: avail.filter((s) => s.period === 'manha'),
      tarde: avail.filter((s) => s.period === 'tarde'),
      noite: avail.filter((s) => s.period === 'noite'),
    };
  }, [slots]);

  const totalAvail = groupedSlots.manha.length + groupedSlots.tarde.length + groupedSlots.noite.length;

  const isDaySelectable = (d: Date) =>
    d >= today && effectiveTenant.workingDays.includes(d.getDay());

  const handleSelectDay = (d: Date) => {
    setSelectedDay(d);
    setSelectedSlot(null);
    setStep('slots');
    setErrorMsg(null);
    if (d.getMonth() !== monthCursor.getMonth() || d.getFullYear() !== monthCursor.getFullYear()) {
      setMonthCursor(new Date(d.getFullYear(), d.getMonth(), 1));
    }
    if (effectiveTenant.slug === 'barber-schedule') {
      void refreshBarberAvailability();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
    const cleanName = guestName.trim();
    const cleanPhone = guestPhone.replace(/\D+/g, '');
    if (cleanName.length < 2) {
      setErrorMsg('Informe seu nome (mínimo 2 caracteres).');
      return;
    }
    if (cleanPhone.length < 10) {
      setErrorMsg('Informe um WhatsApp válido com DDD.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const sb = getSupabase();
      let persisted = false;

      if (effectiveTenant.slug === 'tattoo-schedule') {
        const syncRes = await fetch('https://tatuador-studio-pro-schedule.vercel.app/api/booking-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantSlug: effectiveTenant.slug,
            guestName: cleanName,
            guestPhone: cleanPhone,
            startAt: selectedSlot.start.toISOString(),
            endAt: selectedSlot.end.toISOString(),
            durationMin: bookingDurationMin,
            notes: guestNotes.trim(),
          }),
        });
        if (!syncRes.ok) throw new Error('booking_sync_failed');
        persisted = true;
      } else if (effectiveTenant.slug === 'barber-schedule') {
        const syncRes = await fetch(`${BARBER_ADMIN_API_BASE}/booking-sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantSlug: effectiveTenant.slug,
            guestName: cleanName,
            guestPhone: cleanPhone,
            serviceName: 'Agendamento',
            startAt: selectedSlot.start.toISOString(),
            endAt: selectedSlot.end.toISOString(),
            durationMin: bookingDurationMin,
            notes: guestNotes.trim(),
          }),
        });
        const data = await syncRes.json().catch(() => ({}));
        if (syncRes.status === 409) {
          setErrorMsg(data?.error || 'Este horário acabou de ser reservado. Escolha outro.');
          await refreshBarberAvailability();
          setSelectedSlot(null);
          setStep('slots');
          return;
        }
        if (!syncRes.ok || !data?.ok || !data?.persisted) {
          throw new Error(data?.error || 'booking_sync_failed');
        }
        persisted = true;
        await refreshBarberAvailability();
      } else if (sb && isSupabaseConfigured && !effectiveTenant.id.startsWith('local-')) {
        const [bRes, lRes] = await Promise.all([
          sb.from('minisite_bookings').insert({
            tenant_id: effectiveTenant.id,
            tenant_slug: effectiveTenant.slug,
            guest_name: cleanName,
            guest_phone: cleanPhone,
            service_name: 'Agendamento',
            start_at: selectedSlot.start.toISOString(),
            end_at: selectedSlot.end.toISOString(),
            status: 'pending',
            notes: guestNotes.trim(),
          }),
          sb.from('minisite_leads').insert({
            tenant_id: effectiveTenant.id,
            tenant_slug: effectiveTenant.slug,
            name: cleanName,
            phone: cleanPhone,
            service_name: 'Agendamento',
            preferred_date: toIsoDate(selectedSlot.start),
            preferred_time: selectedSlot.label,
            notes: guestNotes.trim(),
            status: 'new',
            source: 'clients-minisites-booking',
          }),
        ]);
        if (bRes.error) throw bRes.error;
        if (lRes.error) throw lRes.error;
        persisted = true;
      }

      if (!persisted) {
        setErrorMsg('Servidor de agendamento indisponível no momento. Tente novamente em instantes.');
        return;
      }

      setConfirmed({
        name: cleanName,
        durationMin: bookingDurationMin,
        start: selectedSlot.start,
        end: selectedSlot.end,
        persisted,
      });
    } catch (err) {
      const msg = err instanceof Error && err.message && err.message !== 'booking_sync_failed'
        ? err.message
        : 'Não foi possível confirmar agora. Tente novamente em alguns segundos.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    const title = `Agendamento — ${effectiveTenant.name}`;
    const details = `Cliente: ${confirmed.name} | Duração: ${confirmed.durationMin} min | Agendado via Liquid Glass Schedule`;
    const gcalUrl = buildGoogleCalendarUrl(title, details, effectiveTenant.address, confirmed.start, confirmed.end);
    return (
      <div className="ticket-card">
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 20,
            margin: '0 auto 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(52, 211, 153, 0.5)',
            color: '#34d399',
          }}
        >
          <CheckCircle2 size={32} />
        </div>
        <h1 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display)', fontSize: 28 }}>
          Horário solicitado!
        </h1>
        <p style={{ margin: '0 0 22px', fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          Tudo certo, <strong style={{ color: '#fff' }}>{confirmed.name}</strong>. Seu pré-agendamento em{' '}
          <strong style={{ color: '#fff' }}>{effectiveTenant.name}</strong> foi registrado e enviado ao painel.
        </p>

        <div className="summary-box" style={{ textAlign: 'left', marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: 'var(--text-muted)' }}>Data</span>
            <strong style={{ color: '#fff', textTransform: 'capitalize' }}>{formatLongDatePt(confirmed.start)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: 'var(--text-muted)' }}>Horário</span>
            <strong style={{ color: '#fff', fontFamily: 'var(--font-mono)' }}>
              {formatTimeBrt(confirmed.start)} – {formatTimeBrt(confirmed.end)}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Duração</span>
            <strong style={{ color: '#fff', fontFamily: 'var(--font-mono)' }}>{confirmed.durationMin} min</strong>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
          <a href={gcalUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
            <ExternalLink size={14} /> Google Calendar
          </a>
          <button
            type="button"
            className="btn-ghost"
            onClick={() =>
              downloadIcsFile(
                title,
                details,
                effectiveTenant.address,
                confirmed.start,
                confirmed.end,
                `${effectiveTenant.slug}-${toIsoDate(confirmed.start)}.ics`,
              )
            }
          >
            <Download size={14} /> Baixar .ics
          </button>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setConfirmed(null);
            setSelectedSlot(null);
            setStep('slots');
            setGuestName('');
            setGuestPhone('');
            setGuestNotes('');
            if (effectiveTenant.slug === 'barber-schedule') {
              void refreshBarberAvailability();
            }
          }}
        >
          Fazer outro agendamento
        </button>
      </div>
    );
  }

  return (
    <main className="booking-shell">
      {/* COL 1: Identidade & Serviços */}
      <section className="booking-col">
        <div className="tenant-avatar">
          {effectiveTenant.category === 'barber' ? <Scissors size={24} /> : <Sparkles size={24} />}
        </div>
        <h1 className="tenant-title">{effectiveTenant.name}</h1>
        <p className="tenant-tagline">{effectiveTenant.tagline}</p>

        <div className="meta-line">
          <MapPin size={14} />
          <span>{effectiveTenant.address}</span>
        </div>
        <div className="meta-line">
          <Clock size={14} />
          <span>
            {effectiveTenant.startTime} às {effectiveTenant.endTime} · {effectiveTenant.slotMin} min
            {effectiveTenant.lunchEnabled ? ` · Almoço ${effectiveTenant.lunchStart}–${effectiveTenant.lunchEnd}` : ''}
          </span>
        </div>

        <div className="summary-box" style={{ marginTop: 18 }}>
          <div style={{ fontWeight: 700, color: '#fff', marginBottom: 4 }}>Como funciona</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            1. Escolha uma data disponível no calendário.
            <br />
            2. Selecione um horário livre.
            <br />
            3. Informe seu nome e WhatsApp para confirmar.
          </div>
        </div>
      </section>

      {/* COL 2: Calendário Mensal Real */}
      <section className="booking-col">
        <div className="cal-header">
          <div className="cal-month-title">
            {MONTHS_PT[monthCursor.getMonth()]} {monthCursor.getFullYear()}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="icon-btn"
              aria-label="Mês anterior"
              onClick={() =>
                setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))
              }
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Próximo mês"
              onClick={() =>
                setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))
              }
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="cal-weekdays">
          {WEEKDAYS_SHORT.map((w) => (
            <div key={w} className="cal-weekday">
              {w}
            </div>
          ))}
        </div>

        <div className="cal-grid">
          {monthCells.map((day) => {
            const inMonth = day.getMonth() === monthCursor.getMonth();
            const selectable = isDaySelectable(day);
            const selected = isSameDay(day, selectedDay);
            const isToday = isSameDay(day, today);
            return (
              <button
                key={day.toISOString()}
                type="button"
                disabled={!selectable}
                className={[
                  'cal-day',
                  !inMonth ? 'is-outside' : '',
                  selected ? 'is-selected' : '',
                  isToday ? 'is-today' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleSelectDay(day)}
              >
                {day.getDate()}
              </button>
            );
          })}
        </div>

        <div className="cal-legend">
          <span>1. Selecione uma data disponível</span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>Fuso BRT (-03:00)</span>
        </div>
      </section>

      {/* COL 3: Turnos & Confirmação */}
      <section className="booking-col">
        {step === 'slots' ? (
          <>
            <h2 className="day-headline">{formatLongDatePt(selectedDay)}</h2>
            <p className="day-sub">
              {totalAvail > 0
                ? `${totalAvail} horários disponíveis (${bookingDurationMin} min)`
                : 'Sem horários livres para esta data'}
            </p>

            {errorMsg && <div className="err-banner">{errorMsg}</div>}

            {totalAvail === 0 ? (
              <div className="summary-box">
                Escolha outro dia no calendário ao lado para visualizar os próximos horários livres.
              </div>
            ) : (
              <div className="slots-scroll">
                {(
                  [
                    ['Manhã', groupedSlots.manha],
                    ['Tarde', groupedSlots.tarde],
                    ['Noite', groupedSlots.noite],
                  ] as const
                ).map(
                  ([label, list]) =>
                    list.length > 0 && (
                      <div key={label}>
                        <div className="slot-group-title">{label}</div>
                        <div className="slot-grid">
                          {list.map((sl) => (
                            <button
                              key={sl.label}
                              type="button"
                              className={`slot-btn ${selectedSlot?.label === sl.label ? 'is-selected' : ''}`}
                              onClick={() => {
                                setSelectedSlot(sl);
                                setStep('form');
                                setErrorMsg(null);
                              }}
                            >
                              {sl.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ),
                )}
              </div>
            )}
          </>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <button
                type="button"
                className="icon-btn"
                aria-label="Voltar para horários"
                onClick={() => setStep('slots')}
              >
                <ArrowLeft size={16} />
              </button>
              <div>
                <h2 className="day-headline" style={{ fontSize: 16, margin: 0 }}>
                  3. Confirmar reserva
                </h2>
                <div className="day-sub" style={{ margin: 0 }}>
                  Preencha seus dados para finalizar
                </div>
              </div>
            </div>

            <div className="summary-box">
              <div style={{ fontWeight: 700, color: '#fff', marginBottom: 3 }}>Resumo do horário</div>
              <div style={{ textTransform: 'capitalize' }}>
                {formatLongDatePt(selectedDay)} ·{' '}
                <span style={{ fontFamily: 'var(--font-mono)', color: '#fff' }}>
                  {selectedSlot?.label}
                </span>{' '}
                ({bookingDurationMin} min)
              </div>
            </div>

            <div className="field">
              <label htmlFor="guest-name">Seu nome</label>
              <input
                id="guest-name"
                type="text"
                required
                minLength={2}
                placeholder="Ex: Mateus Celestino"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="guest-phone">WhatsApp com DDD</label>
              <input
                id="guest-phone"
                type="tel"
                required
                placeholder="(31) 99999-9999"
                value={guestPhone}
                onChange={(e) => setGuestPhone(formatPhoneBR(e.target.value))}
              />
            </div>

            <div className="field">
              <label htmlFor="guest-notes">Observação (opcional)</label>
              <textarea
                id="guest-notes"
                rows={3}
                placeholder="Alguma observação ou preferência (opcional)..."
                value={guestNotes}
                onChange={(e) => setGuestNotes(e.target.value)}
              />
            </div>

            {errorMsg && <div className="err-banner">{errorMsg}</div>}

            <div style={{ marginTop: 'auto' }}>
              <button type="submit" className="btn-primary" disabled={submitting}>
                <CalendarCheck2 size={16} />
                {submitting ? 'Confirmando...' : 'Confirmar Agendamento'}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
