import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  LogOut,
  RefreshCw,
  Scissors,
  Search,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  getSupabase,
  isSupabaseConfigured,
  type MinisiteBooking,
  type MinisiteLead,
  type MinisiteTenant,
} from '../lib/minisites';

const STATUS_STYLE: Record<string, { label: string; bg: string; color: string; border: string }> = {
  new: { label: 'Novo', bg: 'rgba(56,189,248,0.16)', color: '#7dd3fc', border: 'rgba(56,189,248,0.45)' },
  pending: { label: 'Pendente', bg: 'rgba(245,158,11,0.16)', color: '#fcd34d', border: 'rgba(245,158,11,0.45)' },
  confirmed: { label: 'Confirmado', bg: 'rgba(16,185,129,0.16)', color: '#6ee7b7', border: 'rgba(16,185,129,0.45)' },
  completed: { label: 'Concluído', bg: 'rgba(139,92,246,0.16)', color: '#c4b5fd', border: 'rgba(139,92,246,0.45)' },
  cancelled: { label: 'Cancelado', bg: 'rgba(239,68,68,0.14)', color: '#fca5a5', border: 'rgba(239,68,68,0.42)' },
};

export function AdminPanel({
  tenants,
  activeSlug,
  onChangeSlug,
}: {
  tenants: MinisiteTenant[];
  activeSlug: string;
  onChangeSlug: (slug: string) => void;
}) {
  const [tab, setTab] = useState<'bookings' | 'leads'>('bookings');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<MinisiteBooking[]>([]);
  const [leads, setLeads] = useState<MinisiteLead[]>([]);

  const sb = getSupabase();
  const activeTenant = tenants.find((t) => t.slug === activeSlug) ?? tenants[0];

  useEffect(() => {
    if (!sb) return;
    void sb.auth.getSession().then(({ data }) => setSessionEmail(data.session?.user?.email ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_ev, s) => setSessionEmail(s?.user?.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, [sb]);

  const fetchAll = useCallback(async () => {
    if (!sb || !sessionEmail || !activeTenant || activeTenant.id.startsWith('local-')) return;
    setLoading(true);
    try {
      const [bRes, lRes] = await Promise.all([
        sb
          .from('minisite_bookings')
          .select('*')
          .eq('tenant_id', activeTenant.id)
          .order('start_at', { ascending: false })
          .limit(200),
        sb
          .from('minisite_leads')
          .select('*')
          .eq('tenant_id', activeTenant.id)
          .order('created_at', { ascending: false })
          .limit(200),
      ]);
      if (!bRes.error && bRes.data) setBookings(bRes.data as MinisiteBooking[]);
      if (!lRes.error && lRes.data) setLeads(lRes.data as MinisiteLead[]);
    } finally {
      setLoading(false);
    }
  }, [sb, sessionEmail, activeTenant]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const q = query.trim().toLowerCase();

  const filteredBookings = useMemo(
    () =>
      bookings.filter((b) => {
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (q && !`${b.guest_name} ${b.guest_phone} ${b.service_name}`.toLowerCase().includes(q)) return false;
        return true;
      }),
    [bookings, statusFilter, q],
  );

  const filteredLeads = useMemo(
    () =>
      leads.filter((l) => {
        if (statusFilter !== 'all' && l.status !== statusFilter) return false;
        if (q && !`${l.name} ${l.phone} ${l.service_name} ${l.notes}`.toLowerCase().includes(q)) return false;
        return true;
      }),
    [leads, statusFilter, q],
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const kpis = {
    totalBookings: bookings.length,
    pendingBookings: bookings.filter((b) => b.status === 'pending').length,
    confirmedBookings: bookings.filter((b) => b.status === 'confirmed').length,
    todayBookings: bookings.filter((b) => b.start_at.slice(0, 10) === todayIso).length,
  };

  async function setRowStatus(table: 'minisite_bookings' | 'minisite_leads', id: string, status: string) {
    if (!sb) return;
    const { error } = await sb.from(table).update({ status }).eq('id', id);
    if (!error) void fetchAll();
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!sb) return;
    setAuthBusy(true);
    setAuthErr(null);
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setAuthErr('Credenciais inválidas ou usuário sem permissão.');
    setAuthBusy(false);
  }

  return (
    <div className="admin-wrap">
      <div className="glass-box" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.14em', color: 'var(--text-muted)', marginBottom: 4 }}>
            <ShieldCheck size={14} /> Painel Multi-Tenant · clients-minisites
          </div>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 26 }}>
            Administração de Agendas &amp; Leads
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {sessionEmail && (
            <>
              <button type="button" className="btn-ghost" onClick={() => void fetchAll()} disabled={loading}>
                <RefreshCw size={14} /> Atualizar
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  if (sb) void sb.auth.signOut();
                  setBookings([]);
                  setLeads([]);
                }}
              >
                <LogOut size={14} /> Sair
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tenant Switcher */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        {tenants.map((t) => {
          const active = t.slug === activeSlug;
          return (
            <button
              key={t.slug}
              type="button"
              onClick={() => onChangeSlug(t.slug)}
              className="glass-box"
              style={{
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                textAlign: 'left',
                borderColor: active ? t.accentHex : 'var(--glass-border)',
                boxShadow: active ? `0 0 0 1px ${t.accentHex} inset, 0 18px 48px rgba(0,0,0,0.45)` : undefined,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: `${t.accentHex}26`,
                    border: `1px solid ${t.accentHex}`,
                    color: '#fff',
                  }}
                >
                  {t.category === 'barber' ? <Scissors size={18} /> : <Sparkles size={18} />}
                </span>
                <div>
                  <div style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>{t.name}</div>
                  <div style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                    /book/{t.slug}
                  </div>
                </div>
              </div>
              <a
                href={`/book/${t.slug}`}
                onClick={(e) => e.stopPropagation()}
                className="icon-btn"
                title="Abrir agenda pública"
              >
                <ExternalLink size={14} />
              </a>
            </button>
          );
        })}
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Agendamentos ({activeTenant?.slug})</div>
          <div className="kpi-value">{kpis.totalBookings}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pendentes</div>
          <div className="kpi-value" style={{ color: '#fcd34d' }}>{kpis.pendingBookings}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Confirmados</div>
          <div className="kpi-value" style={{ color: '#6ee7b7' }}>{kpis.confirmedBookings}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Leads / Briefings</div>
          <div className="kpi-value" style={{ color: '#7dd3fc' }}>{leads.length}</div>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <div className="glass-box">
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>
            Aguardando credenciais Supabase <code style={{ color: '#fcd34d' }}>clients-minisites</code>
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            A migration SQL com RLS multi-tenant está em{' '}
            <code>supabase/migrations/20261222000001_clients_minisites.sql</code>. Configure{' '}
            <code>VITE_CLIENTS_MINISITES_URL</code> e <code>VITE_CLIENTS_MINISITES_ANON_KEY</code> na Vercel para ativar o
            login e carregar os dados reais de <strong>barber-schedule</strong> e <strong>tattoo-schedule</strong>.
          </p>
        </div>
      ) : !sessionEmail ? (
        <div className="glass-box">
          <form onSubmit={handleLogin} style={{ maxWidth: 400, margin: '0 auto' }}>
            <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--font-display)', fontSize: 20 }}>
              Login Administrativo
            </h2>
            <div className="field">
              <label htmlFor="admin-email">E-mail</label>
              <input id="admin-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="admin-pass">Senha</label>
              <input id="admin-pass" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {authErr && <div className="err-banner">{authErr}</div>}
            <button type="submit" className="btn-primary" disabled={authBusy}>
              {authBusy ? 'Entrando...' : 'Entrar no Painel'}
            </button>
          </form>
        </div>
      ) : (
        <div className="glass-box" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`pill-link ${tab === 'bookings' ? 'is-active' : ''}`}
                onClick={() => setTab('bookings')}
              >
                Agendamentos ({bookings.length})
              </button>
              <button
                type="button"
                className={`pill-link ${tab === 'leads' ? 'is-active' : ''}`}
                onClick={() => setTab('leads')}
              >
                Leads ({leads.length})
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }} />
                <input
                  type="search"
                  placeholder="Buscar nome ou telefone..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  style={{
                    padding: '8px 12px 8px 32px',
                    borderRadius: 10,
                    background: 'rgba(9, 11, 18, 0.85)',
                    border: '1px solid var(--glass-border-strong)',
                    color: '#fff',
                    fontSize: 13,
                    outline: 'none',
                  }}
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'rgba(9, 11, 18, 0.85)',
                  border: '1px solid var(--glass-border-strong)',
                  color: '#fff',
                  fontSize: 13,
                }}
              >
                <option value="all">Todos os status</option>
                <option value="new">Novo</option>
                <option value="pending">Pendente</option>
                <option value="confirmed">Confirmado</option>
                <option value="completed">Concluído</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
          </div>

          {tab === 'bookings' ? (
            filteredBookings.length === 0 ? (
              <p style={{ margin: '8px 0', fontSize: 13, color: 'var(--text-muted)' }}>Nenhum agendamento encontrado.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {filteredBookings.map((b) => {
                  const st = STATUS_STYLE[b.status] ?? STATUS_STYLE.pending;
                  return (
                    <div key={b.id} className="row-card">
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14.5, color: '#fff' }}>
                          {b.guest_name} <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>· {b.service_name}</span>
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                          {new Date(b.start_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} ·{' '}
                          <a
                            href={`https://wa.me/55${b.guest_phone.replace(/^55/, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#6ee7b7', textDecoration: 'none' }}
                          >
                            {b.guest_phone}
                          </a>
                          {b.notes ? ` · ${b.notes}` : ''}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="status-badge" style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
                          {st.label}
                        </span>
                        <button type="button" className="icon-btn" title="Confirmar" onClick={() => void setRowStatus('minisite_bookings', b.id, 'confirmed')}>
                          <CheckCircle2 size={15} />
                        </button>
                        <button type="button" className="icon-btn" title="Cancelar" onClick={() => void setRowStatus('minisite_bookings', b.id, 'cancelled')}>
                          <XCircle size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredLeads.length === 0 ? (
            <p style={{ margin: '8px 0', fontSize: 13, color: 'var(--text-muted)' }}>Nenhum lead encontrado.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredLeads.map((l) => {
                const st = STATUS_STYLE[l.status] ?? STATUS_STYLE.new;
                return (
                  <div key={l.id} className="row-card">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14.5, color: '#fff' }}>
                        {l.name} <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>· {l.service_name || 'Contato'}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {l.phone}
                        {l.preferred_date ? ` · ${l.preferred_date}${l.preferred_time ? ` ${l.preferred_time}` : ''}` : ''}
                        {l.notes ? ` · ${l.notes.slice(0, 120)}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="status-badge" style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
                        {st.label}
                      </span>
                      <button type="button" className="icon-btn" title="Confirmar" onClick={() => void setRowStatus('minisite_leads', l.id, 'confirmed')}>
                        <CheckCircle2 size={15} />
                      </button>
                      <button type="button" className="icon-btn" title="Cancelar" onClick={() => void setRowStatus('minisite_leads', l.id, 'cancelled')}>
                        <XCircle size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
