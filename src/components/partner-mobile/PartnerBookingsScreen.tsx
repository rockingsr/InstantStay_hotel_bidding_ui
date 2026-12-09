// PartnerBookingsScreen.tsx — Partner Mobile Bookings Screen with live Check-In action
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Clock,
  CheckCircle2,
  XCircle,
  User,
} from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';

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
  const inr = p > 10_000_000 ? p / 100000000 : p / 100;
  return `₹${Math.round(inr).toLocaleString('en-IN')}`;
};

const statusColor = (s: string): string => {
  if (s === 'COMMITTED' || s === 'PAYMENT_CONFIRMED') {
    return 'text-[#1F6F54] bg-[#1F6F54]/10 border-[#1F6F54]/20';
  }
  if (s === 'CHECKED_IN') return 'text-sky-700 bg-sky-50 border-sky-200';
  if (s === 'COMPLETED') return 'text-[#57534E] bg-[#F3EDE3] border-[#E7E0D5]';
  if (s === 'CANCELLED' || s === 'REFUNDED') return 'text-red-700 bg-red-50 border-red-200';
  return 'text-[#B45309] bg-amber-50 border-amber-200';
};

const statusLabel = (s: string): string => {
  if (s === 'COMMITTED' || s === 'PAYMENT_CONFIRMED') return 'Confirmed';
  if (s === 'CHECKED_IN') return 'Checked In';
  if (s === 'COMPLETED') return 'Completed';
  if (s === 'CANCELLED') return 'Cancelled';
  if (s === 'REFUNDED') return 'Refunded';
  if (s === 'PAYMENT_PENDING') return 'Payment Pending';
  return s;
};

export default function PartnerBookingsScreen({
  partnerToken,
  onBack,
}: PartnerBookingsScreenProps) {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'today' | 'upcoming' | 'past'>('today');
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const token = partnerToken || sessionStorage.getItem('instay_partner_token') || '';

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    const fetchBookings = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/partner/bookings?limit=50`, {
          headers: buildApiHeaders(token),
        });
        if (res.ok) {
          const data = await res.json();
          setBookings(data.bookings || []);
        }
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [token]);

  const handleCheckIn = async (bookingId: string) => {
    setBusyBookingId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/partner/bookings/${encodeURIComponent(bookingId)}/check-in`,
        {
          method: 'POST',
          headers: buildApiHeaders(token),
        }
      );
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Check-in failed'));
      }
      const now = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.booking_id === bookingId ? { ...b, status: 'CHECKED_IN', checked_in_at: now } : b
        )
      );
      setFeedback(`Booking ${bookingId} checked in successfully.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleCancel = async (bookingId: string) => {
    setBusyBookingId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/bookings/${encodeURIComponent(bookingId)}/cancel`,
        {
          method: 'POST',
          headers: buildApiHeaders(token),
        }
      );
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Cancellation failed'));
      }
      setBookings((prev) =>
        prev.map((b) => (b.booking_id === bookingId ? { ...b, status: 'CANCELLED' } : b))
      );
      setFeedback(`Booking ${bookingId} cancelled.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Cancellation failed');
    } finally {
      setBusyBookingId(null);
    }
  };

  const filtered = bookings.filter((b) => {
    const today = new Date().toISOString().slice(0, 10);
    if (filter === 'today') {
      return b.checkin_date === today || b.status === 'CHECKED_IN';
    }
    if (filter === 'upcoming') {
      return (
        b.checkin_date > today && (b.status === 'COMMITTED' || b.status === 'PAYMENT_CONFIRMED')
      );
    }
    return filter === 'past';
  });

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex flex-col max-w-md mx-auto">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E7E0D5] bg-white flex items-center gap-3">
        <Link
          to="/partner-mobile/home"
          onClick={(e) => {
            if (onBack) {
              e.preventDefault();
              onBack();
            }
          }}
          className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#1C1917]"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <h1 className="font-serif text-xl font-semibold text-[#1C1917]">Bookings</h1>
      </div>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Booking filter tabs"
        className="flex gap-2 px-4 py-2.5 bg-white border-b border-[#E7E0D5]"
      >
        {(
          [
            { id: 'today', label: 'Today' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'past', label: 'Past' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={filter === tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition border ${
              filter === tab.id
                ? 'bg-[#C25E3A] text-white border-[#C25E3A]'
                : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E0D5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-xl bg-[#1F6F54]/10 border border-[#1F6F54]/20 text-xs text-[#1F6F54] font-medium">
          {feedback}
        </div>
      )}

      {/* Booking List */}
      <div className="flex-1 p-4 space-y-3 overflow-y-auto">
        {loading ? (
          <div className="text-center py-12 text-[#78716C] text-xs">Loading bookings...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14 bg-white border border-[#E7E0D5] rounded-2xl p-6">
            <Calendar className="w-10 h-10 mx-auto mb-3 text-[#A8A29E]" />
            <p className="font-semibold text-[#1C1917] text-sm">No bookings</p>
            <p className="text-xs text-[#57534E] mt-1">
              {filter === 'today' && 'No bookings scheduled for today.'}
              {filter === 'upcoming' && 'No upcoming confirmed bookings.'}
              {filter === 'past' && 'No past bookings to display.'}
            </p>
          </div>
        ) : (
          filtered.map((b) => (
            <div
              key={b.booking_id}
              className="bg-white border border-[#E7E0D5] rounded-2xl p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono text-[#78716C]">{b.booking_id}</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${statusColor(
                    b.status
                  )}`}
                >
                  {statusLabel(b.status)}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#1C1917] font-medium">
                <User className="w-3.5 h-3.5 text-[#C25E3A]" />
                <span>Guest ••{b.guest_phone_last4 || '••••'}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-[#57534E]">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#78716C]" />
                  <span>{b.checkin_date}</span>
                </div>
                {b.tier_name && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#78716C]" />
                    <span>{b.tier_name}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#F3EDE3] tabular-nums">
                <span className="text-[11px] text-[#78716C] uppercase font-semibold">Amount</span>
                <span className="text-base font-bold font-mono text-[#1C1917]">
                  {formatPaise(b.gross_bid_paise)}
                </span>
              </div>

              {(b.status === 'COMMITTED' || b.status === 'PAYMENT_CONFIRMED') && !b.checked_in_at && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyBookingId === b.booking_id}
                    onClick={() => handleCheckIn(b.booking_id)}
                    className="flex-1 min-h-[42px] py-2 rounded-xl bg-[#1F6F54] hover:bg-[#175742] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Check In
                  </button>
                  <button
                    type="button"
                    disabled={busyBookingId === b.booking_id}
                    onClick={() => handleCancel(b.booking_id)}
                    className="flex-1 min-h-[42px] py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                </div>
              )}

              {b.checked_in_at && (
                <div className="flex items-center gap-1.5 text-[11px] text-[#1F6F54] pt-1 font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  Checked in at{' '}
                  {new Date(b.checked_in_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Bottom Tab Bar */}
      <nav className="sticky bottom-0 bg-white/95 backdrop-blur border-t border-[#E7E0D5] px-4 py-3 flex items-center justify-around text-xs font-semibold">
        <Link to="/partner-mobile/home" className="text-[#57534E] hover:text-[#1C1917]">
          Home
        </Link>
        <Link to="/partner-mobile/bookings" className="text-[#C25E3A]">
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
