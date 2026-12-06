// PartnerHomeScreen.tsx — Partner Mobile App Home Screen (Capacitor-native PWA)

import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar, Settings, Bell, BellOff, IndianRupee,
  TrendingUp, Users, Shield, ChevronRight, Wifi, WifiOff
} from 'lucide-react';
import { API_BASE } from '@/config/api';
import { getPushPermission, requestPushPermission } from '@/components/partner-mobile/PartnerPushService';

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
        const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

        // Fetch today's bookings count
        const [bookingsRes] = await Promise.all([
          fetch(`${API_BASE}/api/v1/partner/bookings/today`, { headers }),
        ]);

        if (bookingsRes.ok) {
          const data = await bookingsRes.json();
          setTodayBookings(data.count || 0);
          setTodayRevenue(data.revenue_paise ? data.revenue_paise / 100000000 : 0);
        }
      } catch {
        // Silently handle
      } finally {
        setLoading(false);
      }
    };

    fetchStats();

    // WebSocket for live bid count
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(
        `${API_BASE.replace('http', 'ws')}/ws`,
        ['instay-v61']
      );
      ws.onopen = () => {
        ws?.send(JSON.stringify({ action: 'AUTH', token }));
      };
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'AUTH_OK') {
            ws?.send(JSON.stringify({ action: 'SUBSCRIBE', channel: 'partner:live' }));
            setWsConnected(true);
          }
          if (msg.type === 'NEW_AUCTION_SESSION' || msg.event === 'NEW_AUCTION_SESSION') {
            setLiveBids(prev => prev + 1);
          }
          if (msg.type === 'BID_ACCEPTED' || msg.event === 'BID_ACCEPTED') {
            setLiveBids(prev => Math.max(0, prev - 1));
          }
        } catch {
          // Ignore malformed
        }
      };
      ws.onclose = () => setWsConnected(false);
    } catch {
      // WebSocket not available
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

  /* ── Render ────────────────────────────────────────────────────────────── */

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto">
      {/* Status Bar */}
      <div className="px-4 py-2 flex items-center justify-between bg-zinc-950/80 border-b border-zinc-800">
        <span className="text-[10px] font-mono text-zinc-500">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        <div className="flex items-center gap-2">
          <span className={`flex items-center gap-1 text-[10px] font-mono ${wsConnected ? 'text-emerald-400' : 'text-red-400'}`}>
            {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {wsConnected ? 'Live' : 'Offline'}
          </span>
          <button
            onClick={togglePush}
            className={`p-1 rounded ${pushEnabled ? 'text-emerald-400' : 'text-zinc-500'}`}
            title={pushEnabled ? 'Notifications on' : 'Notifications off'}
          >
            {pushEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="px-4 py-4 border-b border-zinc-800">
        <h1 className="text-lg font-bold text-white">{propertyName || 'Partner Desk'}</h1>
        <p className="text-xs text-zinc-400 mt-0.5">Welcome back, manager</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 p-4">
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-zinc-400 uppercase font-bold">Live Bids</span>
            <span className={`text-[10px] font-mono ${liveBids > 0 ? 'text-[#a3e635] animate-pulse' : 'text-zinc-500'}`}>
              {liveBids > 0 ? '● LIVE' : 'Idle'}
            </span>
          </div>
          <div className="text-3xl font-black text-white mt-2">{loading ? '...' : liveBids}</div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
          <span className="text-[10px] text-zinc-400 uppercase font-bold">Today's Bookings</span>
          <div className="text-3xl font-black text-sky-400 mt-2">{loading ? '...' : todayBookings}</div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-zinc-400 uppercase font-bold">Today's Revenue</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-black text-[#a3e635] mt-2">
            {loading ? '...' : `₹${todayRevenue.toLocaleString('en-IN')}`}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="px-4 space-y-2">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Quick Actions</h3>

        <Link
          to="/partner-mobile/bookings"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate('bookings');
            }
          }}
          className="w-full p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between hover:border-zinc-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-sm font-bold text-white block">Today&apos;s Bookings</span>
              <span className="text-[10px] text-zinc-500">Check-ins, check-outs, room assignments</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-zinc-600" />
        </Link>

        <Link
          to="/partner-mobile/bookings"
          onClick={(e) => {
            e.preventDefault();
            navigate('/partner-mobile/bookings');
          }}
          className="w-full p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between hover:border-zinc-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-sm font-bold text-white block">Revenue &amp; Payouts</span>
              <span className="text-[10px] text-zinc-500">Earnings, commission, settlement status</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-zinc-600" />
        </Link>

        <Link
          to="/partner"
          className="w-full p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between hover:border-zinc-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Users className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-sm font-bold text-white block">Room Inventory</span>
              <span className="text-[10px] text-zinc-500">Adjust availability, walk-in stepper</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-zinc-600" />
        </Link>

        <Link
          to="/partner-mobile/settings"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate('settings');
            }
          }}
          className="w-full p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between hover:border-zinc-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-zinc-500/10 border border-zinc-500/30 flex items-center justify-center text-zinc-400">
              <Settings className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-sm font-bold text-white block">Settings &amp; OTA</span>
              <span className="text-[10px] text-zinc-500">Autopilot, push notifications, channel managers</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-zinc-600" />
        </Link>
      </div>

      {/* OTA Status */}
      <div className="px-4 mt-4 mb-8">
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-white">OTA Integration</span>
          </div>
          <p className="text-[10px] text-zinc-400 leading-relaxed">
            Your channel managers keep availability synced across Booking.com, MakeMyTrip, Agoda, and more.
            Auto-reject overbookings and maintain rate parity.
          </p>
        </div>
      </div>
      {/* Bottom Tab Bar */}
      <nav className="mt-auto sticky bottom-0 bg-zinc-950/95 border-t border-zinc-800 px-4 py-2.5 flex items-center justify-around text-[11px] font-mono">
        <Link to="/partner-mobile/home" className="text-sky-400 font-bold">Home</Link>
        <Link to="/partner-mobile/bookings" className="text-zinc-400 hover:text-white">Bookings</Link>
        <Link to="/partner-mobile/settings" className="text-zinc-400 hover:text-white">Settings</Link>
        <Link to="/partner" className="text-zinc-400 hover:text-white">Desktop</Link>
      </nav>
    </div>
  );
}
