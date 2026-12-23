import { useMemo, useState } from 'react';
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
  formatPhoneBR,
  getSupabase,
  isSupabaseConfigured,
  type MinisiteTenant,
} from '../lib/minisites';
import {
  buildGoogleCalendarUrl,
  buildMonthGrid,
  downloadIcsFile,
  formatLongDatePt,
  generateDaySlots,
  isSameDay,
  MONTHS_PT,
  startOfDay,
  toIsoDate,
  WEEKDAYS_SHORT,
  type SlotItem,
} from '../utils/calendar';

export function BookingExperience({ tenant }: { tenant: MinisiteTenant }) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [monthCursor, setMonthCursor] = useState<Date>(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState<Date>(() => {
    const now = new Date();
    const base = now.getHours() >= 19 ? new Date(today.getTime() + 86400000) : today;
    // Skip non-working days
    for (let i = 0; i < 7; i++) {
      const candidate = new Date(base.getTime() + i * 86400000);
      if (tenant.workingDays.includes(candidate.getDay())) return candidate;
    }
    return base;
  });
  const [selectedServiceId, setSelectedServiceId] = useState<string>(tenant.services[0]?.id ?? '');
  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);
  const [step, setStep] = useState<'slots' | 'form'>('slots');

  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestNotes, setGuestNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    name: string;
    service: string;
    durationMin: number;
    start: Date;
    end: Date;
    persisted: boolean;
  } | null>(null);

  const activeService = useMemo(
    () => tenant.services.find((s) => s.id === selectedServiceId) ?? tenant.services[0],
    [tenant.services, selectedServiceId],
  );

  const monthCells = useMemo(() => buildMonthGrid(monthCursor), [monthCursor]);

  const slots = useMemo(
    () => generateDaySlots(selectedDay, tenant, activeService.durationMin),
    [selectedDay, tenant, activeService.durationMin],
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
    d >= today && tenant.workingDays.includes(d.getDay());

  const handleSelectDay = (d: Date) => {
    setSelectedDay(d);
    setSelectedSlot(null);
    setStep('slots');
    if (d.getMonth() !== monthCursor.getMonth() || d.getFullYear() !== monthCursor.getFullYear()) {
      setMonthCursor(new Date(d.getFullYear(), d.getMonth(), 1));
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
      if (sb && isSupabaseConfigured && !tenant.id.startsWith('local-')) {
        const [bRes, lRes] = await Promise.all([
          sb.from('minisite_bookings').insert({
            tenant_id: tenant.id,
            tenant_slug: tenant.slug,
            guest_name: cleanName,
            guest_phone: cleanPhone,
            service_name: activeService.name,
            start_at: selectedSlot.start.toISOString(),
            end_at: selectedSlot.end.toISOString(),
            status: 'pending',
            notes: guestNotes.trim(),
          }),
          sb.from('minisite_leads').insert({
            tenant_id: tenant.id,
            tenant_slug: tenant.slug,
            name: cleanName,
            phone: cleanPhone,
            service_name: activeService.name,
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
      setConfirmed({
        name: cleanName,
        service: activeService.name,
        durationMin: activeService.durationMin,
        start: selectedSlot.start,
        end: selectedSlot.end,
        persisted,
      });
    } catch {
      setErrorMsg('Não foi possível confirmar agora. Tente novamente em alguns segundos.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    const title = `${confirmed.service} — ${tenant.name}`;
    const details = `Cliente: ${confirmed.name} | Duração: ${confirmed.durationMin} min | Agendado via Liquid Glass Schedule`;
    const gcalUrl = buildGoogleCalendarUrl(title, details, tenant.address, confirmed.start, confirmed.end);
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
          <strong style={{ color: '#fff' }}>{tenant.name}</strong> foi registrado.
        </p>

        <div className="summary-box" style={{ textAlign: 'left', marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: 'var(--text-muted)' }}>Serviço</span>
            <strong style={{ color: '#fff' }}>{confirmed.service}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: 'var(--text-muted)' }}>Data</span>
            <strong style={{ color: '#fff', textTransform: 'capitalize' }}>{formatLongDatePt(confirmed.start)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Horário</span>
            <strong style={{ color: '#fff', fontFamily: 'var(--font-mono)' }}>
              {confirmed.start.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} –{' '}
              {confirmed.end.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </strong>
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
                tenant.address,
                confirmed.start,
                confirmed.end,
                `${tenant.slug}-${toIsoDate(confirmed.start)}.ics`,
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
          }}
        >
          Fazer outro agendamento
        </button>

        {!confirmed.persisted && (
          <p style={{ margin: '14px 0 0', fontSize: 11.5, color: 'var(--text-muted)' }}>
            Conecte as env vars do projeto Supabase <code>clients-minisites</code> para persistência em tempo real.
          </p>
        )}
      </div>
    );
  }

  return (
    <main className="booking-shell">
      {/* COL 1: Identidade & Serviços */}
      <section className="booking-col">
        <div className="tenant-avatar">
          {tenant.category === 'barber' ? <Scissors size={24} /> : <Sparkles size={24} />}
        </div>
        <h1 className="tenant-title">{tenant.name}</h1>
        <p className="tenant-tagline">{tenant.tagline}</p>

        <div className="meta-line">
          <MapPin size={14} />
          <span>{tenant.address}</span>
        </div>
        <div className="meta-line">
          <Clock size={14} />
          <span>
            {tenant.startTime} às {tenant.endTime} · {tenant.slotMin} min
            {tenant.lunchEnabled ? ` · Almoço ${tenant.lunchStart}–${tenant.lunchEnd}` : ''}
          </span>
        </div>

        <div className="section-label">1. Escolha o serviço</div>
        <div className="service-list">
          {tenant.services.map((svc) => {
            const isSel = svc.id === activeService.id;
            return (
              <button
                key={svc.id}
                type="button"
                className={`service-card ${isSel ? 'is-selected' : ''}`}
                onClick={() => {
                  setSelectedServiceId(svc.id);
                  setSelectedSlot(null);
                  setStep('slots');
                }}
              >
                <div className="service-card-top">
                  <span className="service-name">{svc.name}</span>
                  <span className="service-dur">{svc.durationMin} min</span>
                </div>
                <div className="service-desc">{svc.description}</div>
              </button>
            );
          })}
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
          <span>2. Selecione uma data disponível</span>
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
                ? `${totalAvail} horários disponíveis · ${activeService.name} (${activeService.durationMin}m)`
                : 'Sem horários livres para esta data'}
            </p>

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
              <div style={{ fontWeight: 700, color: '#fff', marginBottom: 3 }}>{activeService.name}</div>
              <div style={{ textTransform: 'capitalize' }}>
                {formatLongDatePt(selectedDay)} ·{' '}
                <span style={{ fontFamily: 'var(--font-mono)', color: '#fff' }}>
                  {selectedSlot?.label}
                </span>{' '}
                ({activeService.durationMin} min)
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
                placeholder="Ex: degradê baixo, barba desenhada..."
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
