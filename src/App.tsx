import { useEffect, useMemo, useState, type CSSProperties } from 'react';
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

  useEffect(() => {
    document.title =
      route.mode === 'admin'
        ? 'Admin · Multi-Tenant Schedule'
        : `Agendamento · ${activeTenant.name}`;
  }, [route.mode, activeTenant.name]);

  const rootStyle = {
    '--accent': activeTenant.accentHex,
    '--accent-soft': activeTenant.accentSoft,
  } as CSSProperties;

  return (
    <div style={rootStyle}>
      <div className="ambient-stage" />
      <div className="ambient-grid" />

      <div className="app-container">
        {route.mode === 'admin' ? (
          <AdminPanel
            tenants={tenants}
            activeSlug={activeTenant.slug}
            onChangeSlug={(slug) => setRoute({ mode: 'admin', slug })}
          />
        ) : (
          /* Client-side view: 100% isolated to the single tenant.
             ZERO cross-niche switcher, ZERO admin links, ZERO multi-tenant exposure. */
          <BookingExperience key={activeTenant.slug} tenant={activeTenant} />
        )}
      </div>
    </div>
  );
}
