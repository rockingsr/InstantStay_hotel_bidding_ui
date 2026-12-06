// BookingHistoryScreen.tsx — Guest booking history & trip manager
import { useState, useEffect } from 'react';
import {
  Calendar, MapPin, Clock, CreditCard, CheckCircle2, XCircle,
  ArrowLeft, RefreshCw, AlertCircle, IndianRupee, Download,
} from 'lucide-react';
import { API_BASE } from '@/config/api';
import type { Booking, BookingListResult, BookingStatus } from '@/types/api';

const API_KEY = import.meta.env.VITE_API_KEY || '';

/* ── API helpers ─────────────────────────────────────────────────────────── */

async function listBookings(
  page = 1,
  limit = 20
): Promise<BookingListResult> {
  const res = await fetch(
    `${API_BASE}/api/v1/guest/bookings?page=${page}&limit=${limit}`,
    {
      headers: {
        'X-API-Key': API_KEY,
        Authorization: `Bearer ${sessionStorage.getItem('instay_guest_token') || ''}`,
      },
    }
  );
  if (!res.ok) throw new Error(`Failed to load bookings: ${res.status}`);
  return res.json();
}

async function cancelBooking(bookingId: string): Promise<{ success: boolean; message: string }> {
  const res = await fetch(
    `${API_BASE}/api/v1/bookings/${encodeURIComponent(bookingId)}/cancel`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY,
        Authorization: `Bearer ${sessionStorage.getItem('instay_guest_token') || ''}`,
      },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Cancellation failed' }));
    throw new Error(err.detail);
  }
  return res.json();
}

async function refundBooking(bookingId: string): Promise<{ success: boolean; message: string }> {
  const res = await fetch(
    `${API_BASE}/api/v1/bookings/${encodeURIComponent(bookingId)}/refund`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY,
        Authorization: `Bearer ${sessionStorage.getItem('instay_guest_token') || ''}`,
      },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Refund failed' }));
    throw new Error(err.detail);
  }
  return res.json();
}

/* ── Sub-components ──────────────────────────────────────────────────────── */

function formatPaise(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; label: string }> = {
    PAYMENT_PENDING: {
      bg: 'bg-amber-500/20',
      text: 'text-amber-400',
      label: 'Payment Pending',
    },
    PAYMENT_CONFIRMED: {
      bg: 'bg-emerald-500/20',
      text: 'text-emerald-400',
      label: 'Confirmed',
    },
    CHECKED_IN: {
      bg: 'bg-sky-500/20',
      text: 'text-sky-400',
      label: 'Checked In',
    },
    COMPLETED: {
      bg: 'bg-emerald-500/20',
      text: 'text-emerald-400',
      label: 'Completed',
    },
    CANCELLED: {
      bg: 'bg-zinc-500/20',
      text: 'text-zinc-400',
      label: 'Cancelled',
    },
    REFUNDED: {
      bg: 'bg-emerald-500/20',
      text: 'text-emerald-400',
      label: 'Refunded',
    },
    REFUND_PENDING: {
      bg: 'bg-amber-500/20',
      text: 'text-amber-400',
      label: 'Refund Pending',
    },
    WALKOUT: {
      bg: 'bg-red-500/20',
      text: 'text-red-400',
      label: 'Walkout',
    },
    EXPIRED: {
      bg: 'bg-red-500/20',
      text: 'text-red-400',
      label: 'Expired',
    },
  };

  const c = config[status] ?? {
    bg: 'bg-zinc-500/20',
    text: 'text-zinc-400',
    label: status,
  };

  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.bg} ${c.text}`}>
      {c.label}
    </span>
  );
}

function BookingCard({
  booking,
  onCancel,
  onRefund,
  onViewStatus,
}: {
  booking: Booking;
  onCancel?: (id: string) => void;
  onRefund?: (id: string) => void;
  onViewStatus?: (id: string) => void;
}) {
  const canCancel =
    booking.status === 'PAYMENT_PENDING' ||
    booking.status === 'PAYMENT_CONFIRMED';

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
      {/* Card header */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-zinc-500" />
          <span className="text-zinc-500 text-[10px] font-mono truncate max-w-[150px]">
            {booking.booking_id}
          </span>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        {/* Price */}
        <div className="flex justify-between items-center">
          <span className="text-zinc-400 text-xs">Total Paid</span>
          <span className="text-white font-bold text-lg">
            {formatPaise(booking.gross_bid_paise)}
          </span>
        </div>

        {/* Breakdown */}
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-zinc-500">
            <span>Tariff</span>
            <span>{formatPaise(booking.base_tariff_paise)}</span>
          </div>
          <div className="flex justify-between text-zinc-500">
            <span>GST</span>
            <span>{formatPaise(booking.room_gst_paise)}</span>
          </div>
          <div className="flex justify-between text-zinc-500">
            <span>Platform fee</span>
            <span>{formatPaise(booking.platform_fee_paise)}</span>
          </div>
          {booking.nights && (
            <div className="flex justify-between text-zinc-500">
              <span>Nights</span>
              <span>{booking.nights}</span>
            </div>
          )}
        </div>

        {/* Dates */}
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Calendar className="w-3.5 h-3.5" />
          <span>{formatDate(booking.checkin_date)}</span>
          <span className="text-zinc-600">·</span>
          <Clock className="w-3.5 h-3.5" />
          <span>Booked {formatDateTime(booking.created_at)}</span>
        </div>

        {/* Geo check-in */}
        {booking.arrival_verified_by_geo && (
          <div className="flex items-center gap-1.5 text-emerald-400 text-xs">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Arrival verified by GPS</span>
          </div>
        )}

        {/* Refund info */}
        {booking.refund_status !== 'NOT_APPLICABLE' && (
          <div className={`flex items-center gap-1.5 text-xs ${
            booking.refund_status === 'REFUNDED' ? 'text-emerald-400' : 'text-amber-400'
          }`}>
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{booking.refund_status}</span>
            {booking.penalty_paise > 0 && (
              <span className="text-zinc-500">
                (Penalty: {formatPaise(booking.penalty_paise)})
              </span>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          {canCancel && onCancel && (
            <button
              type="button"
              onClick={() => onCancel(booking.booking_id)}
              className="flex-1 py-2 rounded-xl border border-red-800 text-red-400 text-xs font-bold hover:bg-red-950/50"
            >
              Cancel Booking
            </button>
          )}
          {onViewStatus && (
            <button
              type="button"
              onClick={() => onViewStatus(booking.booking_id)}
              className="flex-1 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold hover:bg-zinc-700"
            >
              View Status
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Tab types ───────────────────────────────────────────────────────────── */

type TabKey = 'upcoming' | 'past' | 'cancelled';

const TABS: { key: TabKey; label: string; filter: (b: Booking) => boolean }[] = [
  {
    key: 'upcoming',
    label: 'Upcoming',
    filter: (b) =>
      ['PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'CHECKED_IN'].includes(b.status),
  },
  {
    key: 'past',
    label: 'Past Stays',
    filter: (b) =>
      ['COMPLETED', 'REFUNDED'].includes(b.status),
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    filter: (b) =>
      ['CANCELLED', 'EXPIRED', 'REFUND_PENDING'].includes(b.status),
  },
];

/* ── Main component ──────────────────────────────────────────────────────── */

interface BookingHistoryScreenProps {
  onBack?: () => void;
}

export default function BookingHistoryScreen({ onBack }: BookingHistoryScreenProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [cancelMsg, setCancelMsg] = useState<string | null>(null);

  const loadBookings = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listBookings(page);
      setBookings(data.bookings ?? []);
      setTotal(data.total);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadBookings(); }, [page]);

  const handleCancel = async (bookingId: string) => {
    setCancelId(bookingId);
    setCancelMsg(null);
    try {
      const result = await cancelBooking(bookingId);
      setCancelMsg(result.message);
      loadBookings(); // Refresh
    } catch (e: unknown) {
      setCancelMsg(e instanceof Error ? e.message : 'Cancel failed');
    } finally {
      setCancelId(null);
    }
  };

  const handleRefund = async (bookingId: string) => {
    try {
      const result = await refundBooking(bookingId);
      loadBookings();
    } catch (e: unknown) {
      setCancelMsg(e instanceof Error ? e.message : 'Refund failed');
    }
  };

  const filtered = bookings.filter((b) => TABS.find((t) => t.key === activeTab)?.filter(b) ?? false);

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 max-w-md mx-auto">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-zinc-950/90 backdrop-blur border-b border-zinc-800 flex items-center gap-3 px-4 py-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <h1 className="text-white font-bold text-lg">My Bookings</h1>
        <button
          type="button"
          onClick={loadBookings}
          className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-300"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-zinc-800">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-3 text-xs font-bold transition border-b-2 ${
              activeTab === tab.key
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <span className="ml-3 text-zinc-400 text-sm">Loading bookings...</span>
          </div>
        )}

        {error && (
          <div className="bg-red-950/50 border border-red-800 rounded-2xl p-4 text-center">
            <p className="text-red-300 text-sm">{error}</p>
            <button
              type="button"
              onClick={loadBookings}
              className="mt-2 text-red-300 underline text-xs"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="text-center py-20">
            <Calendar className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-400 text-sm">
              {activeTab === 'upcoming'
                ? 'No upcoming bookings. Start bidding to find a hotel!'
                : activeTab === 'past'
                ? 'No past stays yet.'
                : 'No cancelled bookings.'}
            </p>
          </div>
        )}

        {!loading &&
          !error &&
          filtered.map((booking) => (
            <BookingCard
              key={booking.booking_id}
              booking={booking}
              onCancel={cancelId === null ? handleCancel : undefined}
              onViewStatus={(id) => handleCancel(id)}
            />
          ))}

        {/* Pagination */}
        {!loading && total > 20 && (
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold disabled:opacity-50"
            >
              Previous
            </button>
            <span className="px-4 py-2 text-zinc-400 text-xs">
              Page {page}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={page * 20 >= total}
              className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Cancel confirmation */}
      {cancelMsg && (
        <div className="fixed bottom-4 left-4 right-4 max-w-md mx-auto bg-zinc-900 border border-zinc-700 rounded-2xl p-4 animate-in slide-in-from-bottom">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {cancelId && <Clock className="w-4 h-4 text-amber-400" />}
              <span className="text-zinc-300 text-sm">{cancelMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setCancelMsg(null)}
              className="text-zinc-500 hover:text-white"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
