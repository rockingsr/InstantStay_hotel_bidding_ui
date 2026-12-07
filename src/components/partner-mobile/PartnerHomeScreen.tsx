// PartnerHomeScreen.tsx — Partner Mobile Home Screen (Warm Luxury Hospitality Light Theme)
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Settings,
  Bell,
  BellOff,
  IndianRupee,
  TrendingUp,
  Users,
  Shield,
  ChevronRight,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { API_BASE, buildApiHeaders, createAuthenticatedSocket } from '@/config/api';
import {
  getPushPermission,
  requestPushPermission,
} from '@/components/partner-mobile/PartnerPushService';

interface PartnerHomeScreenProps {
  partnerToken: string;
  propertyName?: string;
  onNavigate?: (screen: string) => void;
}

export default function PartnerHomeScreen({
  partnerToken,
  propertyName,
  onNavigate,
}: PartnerHomeScreenProps) {
  const navigate = useNavigate();
  const [liveBids, setLiveBids] = useState<number>(0);
  const [todayBookings, setTodayBookings] = useState<number>(0);
  const [todayRevenue, setTodayRevenue] = useState<number>(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  const token = partnerToken || sessionStorage.getItem('instay_partner_token') || '';

  useEffect(() => {
    getPushPermission().then((granted) => setPushEnabled(granted));
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    const fetchStats = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/partner/bookings/today`, {
          headers: buildApiHeaders(token),
        });
        if (res.ok) {
          const data = await res.json();
          setTodayBookings(data.count || 0);
          setTodayRevenue(data.revenue_paise ? data.revenue_paise / 100000000 : 0);
        }
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    };

    fetchStats();

    let ws: WebSocket | undefined;
    try {
      ws = createAuthenticatedSocket({
        token,
        channel: 'partner:live',
        onOpen: () => setWsConnected(true),
        onClose: () => setWsConnected(false),
        onMessage: (msg) => {
          const eventType = String(msg.type || msg.event || '');
          if (eventType === 'NEW_AUCTION_SESSION' || eventType === 'NEW_GUEST_BID') {
            setLiveBids((prev) => prev + 1);
          }
          if (eventType === 'BID_ACCEPTED' || eventType === 'AUCTION_CLOSED') {
            setLiveBids((prev) => Math.max(0, prev - 1));
          }
        },
      });
    } catch {
      /* WebSocket not available */
    }

    return () => {
      ws?.close();
    };
  }, [token]);

  const togglePush = async () => {
    if (!pushEnabled) {
      const granted = await requestPushPermission();
      setPushEnabled(granted);
    } else {
      setPushEnabled(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex flex-col max-w-md mx-auto">
      {/* Status Bar */}
      <div className="px-4 py-2.5 flex items-center justify-between bg-white border-b border-[#E7E0D5]">
        <span className="text-[11px] font-mono text-[#78716C] tabular-nums">
          {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
        <div className="flex items-center gap-2.5">
          <span
            className={`flex items-center gap-1 text-[11px] font-medium ${
              wsConnected ? 'text-[#1F6F54]' : 'text-[#B45309]'
            }`}
          >
            {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {wsConnected ? 'Live' : 'Offline'}
          </span>
          <button
            type="button"
            onClick={togglePush}
            className={`p-1.5 rounded-lg ${
              pushEnabled ? 'text-[#1F6F54] bg-[#1F6F54]/10' : 'text-[#78716C]'
            }`}
            title={pushEnabled ? 'Notifications on' : 'Notifications off'}
          >
            {pushEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="px-4 py-4 border-b border-[#E7E0D5] bg-[#FAF7F2]">
        <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">
          {propertyName || 'Partner Desk'}
        </h1>
        <p className="text-xs text-[#57534E] mt-0.5">Front-Desk Operations Overview</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 p-4 tabular-nums">
        <div className="bg-white border border-[#E7E0D5] p-4 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#78716C] uppercase font-semibold">Live Bids</span>
            <span
              className={`text-[10px] font-mono font-semibold ${
                liveBids > 0 ? 'text-[#C25E3A]' : 'text-[#78716C]'
              }`}
            >
              {liveBids > 0 ? '● LIVE' : 'Idle'}
            </span>
          </div>
          <div className="text-3xl font-bold text-[#1C1917] mt-2 font-mono">
            {loading ? '...' : liveBids}
          </div>
        </div>

        <div className="bg-white border border-[#E7E0D5] p-4 rounded-2xl shadow-xs">
          <span className="text-[10px] text-[#78716C] uppercase font-semibold">
            Today&apos;s Bookings
          </span>
          <div className="text-3xl font-bold text-[#C25E3A] mt-2 font-mono">
            {loading ? '...' : todayBookings}
          </div>
        </div>

        <div className="bg-white border border-[#E7E0D5] p-4 rounded-2xl col-span-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#78716C] uppercase font-semibold">
              Today&apos;s Revenue
            </span>
            <TrendingUp className="w-4 h-4 text-[#1F6F54]" />
          </div>
          <div className="text-3xl font-bold text-[#1F6F54] mt-2 font-mono">
            {loading ? '...' : `₹${todayRevenue.toLocaleString('en-IN')}`}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="px-4 space-y-2.5">
        <h3 className="text-[11px] font-semibold text-[#57534E] uppercase tracking-wider">
          Quick Actions
        </h3>

        <Link
          to="/partner-mobile/bookings"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate('bookings');
            }
          }}
          className="w-full p-4 rounded-2xl bg-white border border-[#E7E0D5] flex items-center justify-between hover:border-[#C25E3A]/60 transition shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C25E3A]/10 border border-[#C25E3A]/20 flex items-center justify-center text-[#C25E3A]">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-sm font-semibold text-[#1C1917] block">
                Today&apos;s Bookings
              </span>
              <span className="text-[11px] text-[#78716C]">Check-ins, arrivals &amp; room status</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#A8A29E]" />
        </Link>

        <Link
          to="/partner-mobile/bookings"
          onClick={(e) => {
            e.preventDefault();
            navigate('/partner-mobile/bookings');
          }}
          className="w-full p-4 rounded-2xl bg-white border border-[#E7E0D5] flex items-center justify-between hover:border-[#C25E3A]/60 transition shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1F6F54]/10 border border-[#1F6F54]/20 flex items-center justify-center text-[#1F6F54]">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-sm font-semibold text-[#1C1917] block">
                Revenue &amp; Payouts
              </span>
              <span className="text-[11px] text-[#78716C]">Settlement status &amp; earnings</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#A8A29E]" />
        </Link>

        <Link
          to="/partner"
          className="w-full p-4 rounded-2xl bg-white border border-[#E7E0D5] flex items-center justify-between hover:border-[#C25E3A]/60 transition shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#B45309]">
              <Users className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-sm font-semibold text-[#1C1917] block">
                Room Inventory &amp; Live Bids
              </span>
              <span className="text-[11px] text-[#78716C]">Walk-in stepper &amp; trading desk</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#A8A29E]" />
        </Link>

        <Link
          to="/partner-mobile/settings"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate('settings');
            }
          }}
          className="w-full p-4 rounded-2xl bg-white border border-[#E7E0D5] flex items-center justify-between hover:border-[#C25E3A]/60 transition shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#57534E]">
              <Settings className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-sm font-semibold text-[#1C1917] block">
                Settings &amp; Alerts
              </span>
              <span className="text-[11px] text-[#78716C]">Autopilot &amp; push notifications</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#A8A29E]" />
        </Link>
      </div>

      {/* OTA Info */}
      <div className="px-4 mt-4 mb-6">
        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center gap-2 mb-1.5">
            <Shield className="w-4 h-4 text-[#1F6F54]" />
            <span className="text-xs font-semibold text-[#1C1917]">Channel Sync Protection</span>
          </div>
          <p className="text-[11px] text-[#57534E] leading-relaxed">
            Connected channel managers keep availability aligned across OTAs and protect against overbookings.
          </p>
        </div>
      </div>

      {/* Bottom Tab Bar */}
      <nav className="mt-auto sticky bottom-0 bg-white/95 backdrop-blur border-t border-[#E7E0D5] px-4 py-3 flex items-center justify-around text-xs font-semibold">
        <Link to="/partner-mobile/home" className="text-[#C25E3A]">
          Home
        </Link>
        <Link to="/partner-mobile/bookings" className="text-[#57534E] hover:text-[#1C1917]">
          Bookings
        </Link>
        <Link to="/partner-mobile/settings" className="text-[#57534E] hover:text-[#1C1917]">
          Settings
        </Link>
        <Link to="/partner" className="text-[#57534E] hover:text-[#1C1917]">
          Desktop
        </Link>
      </nav>
    </div>
  );
}
