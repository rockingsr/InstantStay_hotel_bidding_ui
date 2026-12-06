// PartnerBookingsScreen.tsx — Partner Mobile App Bookings Screen

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Calendar, MapPin, Clock,
  CheckCircle2, XCircle, User,
} from 'lucide-react';
import { API_BASE } from '@/config/api';

interface PartnerBookingsScreenProps {
  partnerToken: string;
  onBack?: () => void;
}

interface BookingItem {
  booking_id: string;
  guest_phone_last4: string;
  property_name?: string;
  tier_name?: string;
  checkin_date: string;
  gross_bid_paise: number;
  status: string;
  checked_in_at?: string;
}

const formatPaise = (p: number): string => {
  const inr = p / 100000000;
  return `₹${inr.toLocaleString('en-IN')}`;
};

const statusColor = (s: string): string => {
  if (s === 'COMMITTED') return 'text-emerald-400 bg-emerald-950/50 border-emerald-800';
  if (s === 'CHECKED_IN') return 'text-sky-400 bg-sky-950/50 border-sky-800';
  if (s === 'COMPLETED') return 'text-zinc-400 bg-zinc-800 border-zinc-700';
  if (s === 'CANCELLED' || s === 'REFUNDED') return 'text-red-400 bg-red-950/50 border-red-800';
  return 'text-amber-400 bg-amber-950/50 border-amber-800';
};

const statusLabel = (s: string): string => {
  if (s === 'COMMITTED') return 'Confirmed';
  if (s === 'CHECKED_IN') return 'Checked In';
  if (s === 'COMPLETED') return 'Completed';
  if (s === 'CANCELLED') return 'Cancelled';
  if (s === 'REFUNDED') return 'Refunded';
  if (s === 'PAYMENT_PENDING') return 'Payment Pending';
  return s;
};

export default function PartnerBookingsScreen({ partnerToken, onBack }: PartnerBookingsScreenProps) {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'today' | 'upcoming' | 'past'>('today');

  const token = partnerToken || sessionStorage.getItem('instay_partner_token') || '';

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    const fetchBookings = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/partner/bookings?limit=50`, { headers });
        if (res.ok) {
          const data = await res.json();
          const list = data.bookings || [];
          setBookings(list);
        }
      } catch {
        // Silently handle
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [token]);

  const filtered = bookings.filter((b) => {
    if (filter === 'today') {
      const today = new Date().toISOString().slice(0, 10);
      return b.checkin_date === today || b.status === 'CHECKED_IN';
    }
    if (filter === 'upcoming') {
      const today = new Date().toISOString().slice(0, 10);
      return b.checkin_date > today && b.status === 'COMMITTED';
    }
    return filter === 'past';
  });

  /* ── Render ────────────────────────────────────────────────────────────── */

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto">
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-3">
        <Link
          to="/partner-mobile/home"
          onClick={(e) => {
            if (onBack) {
              e.preventDefault();
              onBack();
            }
          }}
          className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <h1 className="text-base font-bold text-white">Bookings</h1>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 px-4 py-2 border-b border-zinc-800/60">
        {(['today', 'upcoming', 'past'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
              filter === f
                ? 'bg-sky-500 text-black'
                : 'bg-zinc-900 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {f} ({f === 'today' ? filtered.length : ''})
          </button>
        ))}
      </div>

      {/* Booking List */}
      <div className="flex-1 p-4 space-y-3 overflow-y-auto">
        {loading ? (
          <div className="text-center py-12 text-zinc-600 text-xs">Loading bookings...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-zinc-500">
            <Calendar className="w-10 h-10 mx-auto mb-3 text-zinc-700" />
            <p className="font-bold text-zinc-300 text-sm">No bookings</p>
            <p className="text-xs mt-1">
              {filter === 'today' && 'No bookings scheduled for today'}
              {filter === 'upcoming' && 'No upcoming confirmed bookings'}
              {filter === 'past' && 'No past bookings to show'}
            </p>
          </div>
        ) : (
          filtered.map((b) => (
            <div
              key={b.booking_id}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3"
            >
              {/* Top Row */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-zinc-500">{b.booking_id}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor(b.status)}`}>
                  {statusLabel(b.status)}
                </span>
              </div>

              {/* Guest Info */}
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <User className="w-3.5 h-3.5 text-zinc-500" />
                <span>Guest ••{b.guest_phone_last4 || '????'}</span>
              </div>

              {/* Room & Date */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-zinc-400">
                  <Calendar className="w-3.5 h-3.5 text-zinc-600" />
                  <span>{b.checkin_date}</span>
                </div>
                {b.tier_name && (
                  <div className="flex items-center gap-1.5 text-zinc-400">
                    <MapPin className="w-3.5 h-3.5 text-zinc-600" />
                    <span>{b.tier_name}</span>
                  </div>
                )}
              </div>

              {/* Amount */}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-800/60">
                <span className="text-[10px] text-zinc-500 uppercase font-bold">Amount</span>
                <span className="text-sm font-black text-white">{formatPaise(b.gross_bid_paise)}</span>
              </div>

              {/* Action Buttons */}
              {b.status === 'COMMITTED' && !b.checked_in_at && (
                <div className="flex gap-2 pt-1">
                  <button className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Check In
                  </button>
                  <button className="flex-1 py-2 rounded-xl bg-red-950/80 hover:bg-red-900/80 text-red-300 border border-red-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95">
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                </div>
              )}

              {b.checked_in_at && (
                <div className="flex items-center gap-1.5 text-[10px] text-sky-400 pt-1">
                  <Clock className="w-3 h-3" />
                  Checked in at {new Date(b.checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Bottom Tab Bar */}
      <nav className="sticky bottom-0 bg-zinc-950/95 border-t border-zinc-800 px-4 py-2.5 flex items-center justify-around text-[11px] font-mono">
        <Link to="/partner-mobile/home" className="text-zinc-400 hover:text-white">Home</Link>
        <Link to="/partner-mobile/bookings" className="text-sky-400 font-bold">Bookings</Link>
        <Link to="/partner-mobile/settings" className="text-zinc-400 hover:text-white">Settings</Link>
        <Link to="/partner" className="text-zinc-400 hover:text-white">Desktop</Link>
      </nav>
    </div>
  );
}
