import { useEffect, useState } from 'react';
import { getConfiguredApiBaseUrl, type AppRole } from './config';
import { ConnectionDrawer } from './components/ConnectionDrawer';
import { GuestView } from './views/GuestView';
import { PartnerView } from './views/PartnerView';
import { AdminView } from './views/AdminView';

function resolveRoleFromPath(pathname: string): AppRole {
  if (pathname.startsWith('/partner')) return 'partner';
  if (pathname.startsWith('/admin')) return 'admin';
  return 'guest';
}

export function App() {
  const [role, setRole] = useState<AppRole>(() => resolveRoleFromPath(window.location.pathname));
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getConfiguredApiBaseUrl());
  const [connectionOpen, setConnectionOpen] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setRole(resolveRoleFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateRole = (nextRole: AppRole) => {
    const targetPath = `/${nextRole}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRole(nextRole);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E4D9C9] bg-[#FAF7F2]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => navigateRole('guest')}
            className="font-editorial text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            InStay
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="flex items-center gap-5 text-sm font-medium sm:gap-7">
            {(
              [
                { id: 'guest', label: 'Guest' },
                { id: 'partner', label: 'Front Desk' },
                { id: 'admin', label: 'Super Admin' },
              ] as const
            ).map((item) => {
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateRole(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-b-2 border-[#B85032] text-[#1C1917]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={() => setConnectionOpen(true)}
            className="min-h-[40px] rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-medium text-white hover:bg-[#B85032] transition-colors whitespace-nowrap shrink-0"
          >
            Backend API
          </button>
        </div>
      </header>

      {/* Role Views */}
      {role === 'guest' && <GuestView apiBaseUrl={apiBaseUrl} />}
      {role === 'partner' && <PartnerView apiBaseUrl={apiBaseUrl} />}
      {role === 'admin' && <AdminView apiBaseUrl={apiBaseUrl} />}

      <ConnectionDrawer
        open={connectionOpen}
        apiBaseUrl={apiBaseUrl}
        onApiBaseUrlChange={setApiBaseUrl}
        onClose={() => setConnectionOpen(false)}
      />
    </div>
  );
}

export default App;
