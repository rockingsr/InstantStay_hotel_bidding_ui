import React, { useState, useEffect, lazy, Suspense } from 'react';
import {
  SplitSquareVertical, Smartphone, Tablet, Layers, Code2, Zap, ShieldAlert,
  Sliders, LayoutGrid, Monitor
} from 'lucide-react';

// Route-level code-splitting: Lazy load each portal to prevent monolithic bundle leaks
const GuestApp = lazy(() => import('./components/GuestApp'));
const PartnerConsole = lazy(() => import('./components/PartnerConsole'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const LaunchHub = lazy(() => import('./components/LaunchHub'));

function PortalLoadingFallback() {
  return (
    <div className="min-h-screen bg-[#07090e] flex flex-col items-center justify-center text-zinc-400 font-mono text-xs gap-3">
      <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      <span>Loading InStay Component...</span>
    </div>
  );
}

const getInitialRoute = () => {
  // Enforce pure Guest mode if built with VITE_TARGET_PORTAL=guest (Capacitor Mobile APK)
  if (import.meta.env.VITE_TARGET_PORTAL === 'guest') {
    return 'guest';
  }

  // 1. Detect if running inside Capacitor native container (Android / iOS)
  if (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
    return 'guest';
  }

  // 2. Detect if running as standalone PWA
  if (typeof window !== 'undefined') {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
      return 'guest';
    }
    if (window.navigator && window.navigator.standalone) {
      return 'guest';
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('app') === 'mobile' || params.get('mode') === 'guest') {
      return 'guest';
    }
  }

  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase().replace('#/', '').replace('#', '');
  if (path.includes('admin') || hash.includes('admin')) return 'admin';
  if (path.includes('guest') || hash.includes('guest')) return 'guest';
  if (path.includes('partner') || hash.includes('partner') || path.includes('hotel')) return 'partner';
  if (path.includes('split') || hash.includes('split')) return 'split';
  if (path.includes('atoms') || hash.includes('atoms')) return 'atoms';
  return 'hub';
};

export default function App() {
  const [currentRoute, setCurrentRoute] = useState(getInitialRoute);
  const [splitTab, setSplitTab] = useState('tri'); // 'tri' | 'guest_desk' | 'admin'

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentRoute(getInitialRoute());
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  const navigate = (route) => {
    const targetUrl = route === 'hub' ? '/' : `/${route}`;
    window.history.pushState({}, '', targetUrl);
    window.location.hash = route === 'hub' ? '' : route;
    setCurrentRoute(route);
  };

  // 1. Dedicated Mobile Guest App Screen (Pure Mobile Viewport)
  if (currentRoute === 'guest' || import.meta.env.VITE_TARGET_PORTAL === 'guest') {
    return (
      <Suspense fallback={<PortalLoadingFallback />}>
        <GuestApp onBackToHub={() => navigate('hub')} />
      </Suspense>
    );
  }

  // 2. Dedicated Hotel Desk Counter Platform (Trading Desk Viewport)
  if (currentRoute === 'partner') {
    return (
      <Suspense fallback={<PortalLoadingFallback />}>
        <PartnerConsole onBackToHub={() => navigate('hub')} />
      </Suspense>
    );
  }

  // 3. Dedicated Global Admin Control Plane (Operations Viewport)
  if (currentRoute === 'admin') {
    return (
      <Suspense fallback={<PortalLoadingFallback />}>
        <AdminDashboard onBackToHub={() => navigate('hub')} />
      </Suspense>
    );
  }

  // 4. Navigation Launchpad Hub
  if (currentRoute === 'hub') {
    return (
      <Suspense fallback={<PortalLoadingFallback />}>
        <LaunchHub onNavigate={navigate} />
      </Suspense>
    );
  }

  // 5. Split Simulator (All 3 Live Portals on One Screen)
  if (currentRoute === 'split') {
    return (
      <Suspense fallback={<PortalLoadingFallback />}>
        <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col font-sans">
          <header className="bg-[#0e131d]/95 border-b border-zinc-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-50 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('hub')}
                className="text-xs font-mono text-zinc-400 hover:text-white px-2.5 py-1 rounded-lg bg-zinc-800 transition"
              >
                ← Launchpad Hub
              </button>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-sm">InStay v3.0 Production Tri-Portal Simulator</span>
                <span className="bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-mono px-2 py-0.5 rounded-full animate-pulse">
                  ALL 3 LIVE
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-xs">
                <button
                  onClick={() => setSplitTab('tri')}
                  className={`px-3 py-1 rounded-md font-medium transition ${
                    splitTab === 'tri' ? 'bg-indigo-600 text-white shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Tri-Portal Live
                </button>
                <button
                  onClick={() => setSplitTab('guest_desk')}
                  className={`px-3 py-1 rounded-md font-medium transition ${
                    splitTab === 'guest_desk' ? 'bg-indigo-600 text-white shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Guest + Desk
                </button>
                <button
                  onClick={() => setSplitTab('admin')}
                  className={`px-3 py-1 rounded-md font-medium transition ${
                    splitTab === 'admin' ? 'bg-indigo-600 text-white shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Admin Control
                </button>
              </div>

              <div className="h-4 w-px bg-zinc-800 mx-1 hidden sm:block" />

              <button
                onClick={() => navigate('guest')}
                className="text-xs font-mono text-[#a3e635] px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hidden md:block"
              >
                /guest ↗
              </button>
              <button
                onClick={() => navigate('partner')}
                className="text-xs font-mono text-sky-400 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hidden md:block"
              >
                /partner ↗
              </button>
              <button
                onClick={() => navigate('admin')}
                className="text-xs font-mono text-amber-400 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hidden md:block"
              >
                /admin ↗
              </button>
            </div>
          </header>

          {/* View Mode 1: Tri-Portal View (Guest + Partner + Admin Live) */}
          {splitTab === 'tri' && (
            <div className="flex-1 max-w-[1920px] w-full mx-auto p-4 md:p-6 space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Screen 1: Guest Mobile Viewport */}
                <div className="xl:col-span-4 flex justify-center">
                  <div className="w-full max-w-[420px] rounded-[38px] border-[6px] border-zinc-800 overflow-hidden shadow-2xl bg-black">
                    <div className="p-2 bg-zinc-900 border-b border-zinc-800 text-[11px] font-mono font-bold text-center text-[#a3e635] flex items-center justify-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>PORTAL 1: GUEST MOBILE (TRAVELER)</span>
                    </div>
                    <GuestApp />
                  </div>
                </div>

                {/* Screen 2: Hotel Desk Console */}
                <div className="xl:col-span-8 space-y-6">
                  <div className="rounded-2xl border-2 border-slate-800 overflow-hidden shadow-xl bg-slate-950">
                    <div className="p-2.5 bg-slate-900 border-b border-slate-800 text-xs font-mono font-bold text-sky-400 flex items-center justify-between px-4">
                      <div className="flex items-center gap-2">
                        <Tablet className="w-4 h-4" />
                        <span>PORTAL 2: HOTEL DESK PARTNER CONSOLE</span>
                      </div>
                      <span className="text-[10px] text-slate-400">Trading Desk & Yield Dispatch</span>
                    </div>
                    <PartnerConsole />
                  </div>

                  {/* Screen 3: Global Admin Control Plane */}
                  <div className="rounded-2xl border-2 border-slate-800 overflow-hidden shadow-xl bg-slate-950">
                    <div className="p-2.5 bg-slate-900 border-b border-slate-800 text-xs font-mono font-bold text-amber-400 flex items-center justify-between px-4">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4" />
                        <span>PORTAL 3: GLOBAL ADMIN CONTROL PLANE (OPERATIONS & GOVERNANCE)</span>
                      </div>
                      <span className="text-[10px] text-slate-400">Geofences • Circuit Breakers • KYC</span>
                    </div>
                    <AdminDashboard />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* View Mode 2: Guest + Desk Only */}
          {splitTab === 'guest_desk' && (
            <div className="flex-1 max-w-[1600px] w-full mx-auto p-4 md:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-5 flex justify-center">
                <div className="w-full max-w-[430px] rounded-[38px] border-[6px] border-zinc-800 overflow-hidden shadow-2xl">
                  <GuestApp />
                </div>
              </div>
              <div className="xl:col-span-7">
                <PartnerConsole />
              </div>
            </div>
          )}

          {/* View Mode 3: Admin Only */}
          {splitTab === 'admin' && (
            <div className="flex-1 max-w-[1600px] w-full mx-auto p-4 md:p-6">
              <AdminDashboard />
            </div>
          )}
        </div>
      </Suspense>
    );
  }

  // 6. Atomic UI Kit Spec
  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 p-6 font-sans">
      <button
        onClick={() => navigate('hub')}
        className="text-xs font-mono text-zinc-400 hover:text-white mb-4 px-3 py-1.5 rounded-lg bg-zinc-800"
      >
        ← Back to Launchpad
      </button>
      <div className="max-w-4xl mx-auto space-y-4">
        <h1 className="text-2xl font-bold text-white">oymyakon_atoms Design System</h1>
        <p className="text-sm text-zinc-400">Atomic UI primitives adapted for high-frequency reverse auctions.</p>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2 font-mono text-xs">
          <div className="text-[#a3e635] font-bold">1. Atoms: BidPricePill, TtlCountdownBar, AegisTrustBadge</div>
          <div className="text-sky-400 font-bold">2. Molecules: FareConfidenceGauge, PerkCounterBadge, StoryAvatarRing</div>
          <div className="text-purple-400 font-bold">3. JNI Bridges: libh3-java.so, libindrivefingerprint.so, libjingle_peerconnection_so.so</div>
        </div>
      </div>
    </div>
  );
}
