// routes.tsx — React Router v7 route definitions for all InStay portals
import { lazy, Suspense } from 'react';
import { Link, Navigate, useRoutes, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from './hooks/useAuth';

// Lazy-load each portal to prevent monolithic bundle leaks
const GuestApp = lazy(() => import('./components/GuestApp'));
const PartnerConsole = lazy(() => import('./components/PartnerConsole'));
const PartnerOnboardingPortal = lazy(
  () => import('./pages/partner/OnboardingPortal'),
);
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const FinanceDashboard = lazy(
  () => import('./pages/admin/FinanceDashboard'),
);
const ChannelManager = lazy(() => import('./pages/admin/ChannelManager'));
const LaunchHub = lazy(() => import('./components/LaunchHub'));

// Login pages
const GuestLogin = lazy(() => import('./pages/guest/GuestLogin'));
const PartnerLogin = lazy(() => import('./pages/partner/PartnerLogin'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));

// Partner-mobile screens
const PartnerHomeScreen = lazy(
  () => import('./components/partner-mobile/PartnerHomeScreen'),
);
const PartnerBookingsScreen = lazy(
  () => import('./components/partner-mobile/PartnerBookingsScreen'),
);
const PartnerSettingsScreen = lazy(
  () => import('./components/partner-mobile/PartnerSettingsScreen'),
);

function PortalLoadingFallback() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center text-[#57534E] text-xs gap-3">
      <div className="w-8 h-8 border-2 border-[#C25E3A] border-t-transparent rounded-full animate-spin" />
      <span className="font-medium tracking-wide">Loading InStay...</span>
    </div>
  );
}

function HubRoute() {
  const navigate = useNavigate();
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <LaunchHub onNavigate={(route) => navigate(`/${route}`)} />
    </Suspense>
  );
}

function GuestLoginRoute() {
  const navigate = useNavigate();
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <GuestLogin onBackToHub={() => navigate('/hub')} />
    </Suspense>
  );
}

function PartnerLoginRoute() {
  const navigate = useNavigate();
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <PartnerLogin onBackToHub={() => navigate('/hub')} />
    </Suspense>
  );
}

function AdminLoginRoute() {
  const navigate = useNavigate();
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <AdminLogin onBackToHub={() => navigate('/hub')} />
    </Suspense>
  );
}

function GuestRoute() {
  const { guestToken } = useAuth();
  const navigate = useNavigate();
  if (!guestToken) return <Navigate to="/guest/login" replace />;
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <GuestApp onBackToHub={() => navigate('/hub')} />
    </Suspense>
  );
}

function PartnerRoute() {
  const { partnerToken, partnerPhone } = useAuth();
  const navigate = useNavigate();
  if (!partnerToken || !partnerPhone) return <Navigate to="/partner/login" replace />;
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <PartnerConsole onBackToHub={() => navigate('/hub')} />
    </Suspense>
  );
}

function PartnerOnboardingRoute() {
  const navigate = useNavigate();
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <PartnerOnboardingPortal
        onBackToHub={() => navigate('/hub')}
        onBoardingComplete={() => navigate('/partner')}
      />
    </Suspense>
  );
}

function AdminRoute() {
  const { adminToken, logout } = useAuth();
  const navigate = useNavigate();
  if (!adminToken) return <Navigate to="/admin/login" replace />;
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <AdminDashboard
        onBackToHub={() => navigate('/hub')}
        onLogout={() => {
          logout();
          navigate('/admin/login');
        }}
      />
    </Suspense>
  );
}

function FinanceRoute() {
  const { adminToken } = useAuth();
  if (!adminToken) return <Navigate to="/admin/login" replace />;
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <div className="min-h-screen bg-[#FAF7F2]">
        <div className="bg-white border-b border-[#E7E0D5] px-4 py-3 flex items-center gap-3">
          <Link
            to="/admin"
            className="text-xs font-medium text-[#57534E] hover:text-[#1C1917] px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E7E0D5] inline-flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Admin Control Plane
          </Link>
        </div>
        <FinanceDashboard token={adminToken} />
      </div>
    </Suspense>
  );
}

function ChannelManagerRoute() {
  const { adminToken } = useAuth();
  if (!adminToken) return <Navigate to="/admin/login" replace />;
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <div className="min-h-screen bg-[#FAF7F2]">
        <div className="bg-white border-b border-[#E7E0D5] px-4 py-3 flex items-center gap-3">
          <Link
            to="/admin"
            className="text-xs font-medium text-[#57534E] hover:text-[#1C1917] px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E7E0D5] inline-flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Admin Control Plane
          </Link>
        </div>
        <ChannelManager token={adminToken} />
      </div>
    </Suspense>
  );
}

function PartnerMobileHomeRoute() {
  const { partnerToken } = useAuth();
  const navigate = useNavigate();
  if (!partnerToken) return <Navigate to="/partner/login" replace />;
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <PartnerHomeScreen
        partnerToken={partnerToken}
        onNavigate={(screen) => navigate(`/partner-mobile/${screen}`)}
      />
    </Suspense>
  );
}

function PartnerMobileBookingsRoute() {
  const { partnerToken } = useAuth();
  if (!partnerToken) return <Navigate to="/partner/login" replace />;
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <PartnerBookingsScreen partnerToken={partnerToken} />
    </Suspense>
  );
}

function PartnerMobileSettingsRoute() {
  const { partnerToken } = useAuth();
  if (!partnerToken) return <Navigate to="/partner/login" replace />;
  return (
    <Suspense fallback={<PortalLoadingFallback />}>
      <PartnerSettingsScreen partnerToken={partnerToken} />
    </Suspense>
  );
}

export default function AppRoutes() {
  return useRoutes([
    { path: '/', element: <Navigate to="/hub" replace /> },
    { path: '/hub', element: <HubRoute /> },

    // Guest portal
    { path: '/guest/login', element: <GuestLoginRoute /> },
    { path: '/guest/home', element: <GuestRoute /> },
    { path: '/guest/bookings', element: <GuestRoute /> },
    { path: '/guest/auction', element: <GuestRoute /> },
    { path: '/guest/enroute', element: <GuestRoute /> },
    { path: '/guest/hotel/:propertyId', element: <GuestRoute /> },
    { path: '/guest', element: <GuestRoute /> },

    // Partner portal
    { path: '/partner/login', element: <PartnerLoginRoute /> },
    { path: '/partner/onboard', element: <PartnerOnboardingRoute /> },
    { path: '/partner', element: <PartnerRoute /> },

    // Partner mobile
    { path: '/partner-mobile/home', element: <PartnerMobileHomeRoute /> },
    { path: '/partner-mobile/bookings', element: <PartnerMobileBookingsRoute /> },
    { path: '/partner-mobile/settings', element: <PartnerMobileSettingsRoute /> },

    // Admin portal
    { path: '/admin/login', element: <AdminLoginRoute /> },
    { path: '/admin/finance', element: <FinanceRoute /> },
    { path: '/admin/channels', element: <ChannelManagerRoute /> },
    { path: '/admin', element: <AdminRoute /> },

    // Catch-all redirect
    { path: '*', element: <Navigate to="/hub" replace /> },
  ]);
}
