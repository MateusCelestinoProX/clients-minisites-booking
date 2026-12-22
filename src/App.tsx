import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Calendar, LayoutDashboard, Scissors, Sparkles } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { BookingExperience } from './components/BookingExperience';
import { DEFAULT_TENANTS, loadTenants, type MinisiteTenant } from './lib/minisites';

function readRoute(): { mode: 'book' | 'admin'; slug: string } {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/admin' || path.startsWith('/admin/')) {
    return { mode: 'admin', slug: 'barber-schedule' };
  }
  if (path.startsWith('/book/')) {
    const raw = decodeURIComponent(path.slice('/book/'.length)).trim();
    if (raw) return { mode: 'book', slug: raw };
  }
  return { mode: 'book', slug: 'barber-schedule' };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [tenants, setTenants] = useState<MinisiteTenant[]>(DEFAULT_TENANTS);

  useEffect(() => {
    void loadTenants().then(setTenants);
    const onPop = () => setRoute(readRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const activeTenant = useMemo(
    () => tenants.find((t) => t.slug === route.slug) ?? tenants[0],
    [tenants, route.slug],
  );

  const navigate = (mode: 'book' | 'admin', slug: string) => {
    const url = mode === 'admin' ? '/admin' : `/book/${slug}`;
    window.history.pushState({}, '', url);
    setRoute({ mode, slug });
  };

  const rootStyle = {
    '--accent': activeTenant.accentHex,
    '--accent-soft': activeTenant.accentSoft,
  } as CSSProperties;

  return (
    <div style={rootStyle}>
      <div className="ambient-stage" />
      <div className="ambient-grid" />

      <div className="app-container">
        <header className="topbar">
          <button
            type="button"
            className="brand-chip"
            style={{ cursor: 'pointer' }}
            onClick={() => navigate('book', activeTenant.slug)}
          >
            <span className="brand-dot" />
            <span>Liquid Glass Schedule</span>
          </button>

          <nav className="top-actions" aria-label="Navegação de agendas">
            {tenants.map((t) => (
              <button
                key={t.slug}
                type="button"
                className={`pill-link ${route.mode === 'book' && route.slug === t.slug ? 'is-active' : ''}`}
                onClick={() => navigate('book', t.slug)}
              >
                {t.category === 'barber' ? <Scissors size={13} /> : <Sparkles size={13} />}
                <span>{t.category === 'barber' ? 'Barber' : 'Tattoo'}</span>
              </button>
            ))}
            <button
              type="button"
              className={`pill-link ${route.mode === 'admin' ? 'is-active' : ''}`}
              onClick={() => navigate('admin', activeTenant.slug)}
            >
              {route.mode === 'admin' ? <Calendar size={13} /> : <LayoutDashboard size={13} />}
              <span>{route.mode === 'admin' ? 'Admin' : 'Painel Admin'}</span>
            </button>
          </nav>
        </header>

        {route.mode === 'admin' ? (
          <AdminPanel
            tenants={tenants}
            activeSlug={activeTenant.slug}
            onChangeSlug={(slug) => setRoute({ mode: 'admin', slug })}
          />
        ) : (
          <BookingExperience key={activeTenant.slug} tenant={activeTenant} />
        )}
      </div>
    </div>
  );
}
